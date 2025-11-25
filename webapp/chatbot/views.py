"""
Views for the chatbot app - Pharaoh AI Tour Guide
"""
import sys
import os
import re
import json
import time
from django.shortcuts import render
from django.http import JsonResponse, StreamingHttpResponse
from django.views.decorators.csrf import csrf_exempt
from rest_framework.decorators import api_view
from rest_framework.response import Response

# Add src to path to access RAG components
BASE_DIR = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
sys.path.insert(0, os.path.join(BASE_DIR, 'src'))

from agents.agent_graph import AgenticRAGBuilder
from agents.tools.document_search_tool import document_search
from agents.tools.web_search_tool import web_search
from agents.tools.image_search_tool import search_images

# Initialize agent once (singleton pattern)
_agent = None
_initialized = False

def get_agent():
    """Get or initialize the RAG agent"""
    global _agent, _initialized
    if not _initialized:
        try:
            rag_builder = AgenticRAGBuilder()
            _agent = rag_builder.create_agent()
            _initialized = True
        except Exception as e:
            print(f"Error initializing agent: {e}")
            _initialized = False
    return _agent


# ============== Page Views ==============

def index(request):
    """Home/Landing page"""
    return render(request, 'chatbot/home.html')


def chat_page(request):
    """Chat interface page"""
    # Get query parameters for pre-filling
    initial_query = request.GET.get('q', '')
    mode = request.GET.get('mode', 'smart')
    return render(request, 'chatbot/chat.html', {
        'initial_query': initial_query,
        'initial_mode': mode
    })


def explore(request):
    """Explore/Learn page"""
    topic = request.GET.get('topic', 'dynasties')
    return render(request, 'chatbot/explore.html', {
        'active_topic': topic
    })


def virtual_tour(request):
    """Virtual Tour page"""
    site = request.GET.get('site', '')
    return render(request, 'chatbot/virtual_tour.html', {
        'initial_site': site
    })


def notebook(request):
    """User notebook/saved items page"""
    return render(request, 'chatbot/notebook.html')


def detect_query_type(message):
    """Detect the type of query based on keywords"""
    message_lower = message.lower()
    
    # Image-related keywords
    image_keywords = ['image', 'photo', 'picture', 'show me', 'photos of', 'images of', 'what does', 'look like']
    if any(kw in message_lower for kw in image_keywords):
        return 'image'
    
    # Web search keywords
    web_keywords = ['latest', 'news', 'current', 'today', 'recent', 'search online', 'search the web']
    if any(kw in message_lower for kw in web_keywords):
        return 'web'
    
    return 'smart'


@api_view(['POST'])
def chat(request):
    """
    Handle chat messages
    Expected JSON: {"message": "user message", "query_type": "general|image|web", "mode": "smart|document|web|image"}
    """
    try:
        data = json.loads(request.body)
        user_message = data.get('message', '')
        mode = data.get('mode', 'smart')
        query_type = data.get('query_type', detect_query_type(user_message))
        
        if not user_message:
            return Response({
                'success': False,
                'error': 'No message provided'
            }, status=400)
        
        images = []
        
        # Process based on mode or auto-detected query type
        if mode == 'document' or query_type == 'document':
            response = document_search.run(user_message)
            tool_used = 'Document Search'
            
        elif mode == 'web' or query_type == 'web':
            response = web_search.run(user_message)
            tool_used = 'Web Search'
            
        elif mode == 'image' or query_type == 'image':
            # Get images as structured data
            images = search_images(user_message, num_results=8)
            if images:
                response = f"I found {len(images)} images related to '{user_message}'. Here are the results:"
            else:
                response = f"I couldn't find images for '{user_message}'. Please try a different search term."
            tool_used = 'Image Search'
            
        elif mode == 'smart':
            agent = get_agent()
            if not agent:
                # Fallback to web search if agent not available
                response = web_search.run(user_message)
                tool_used = 'Web Search (Fallback)'
            else:
                response = agent.run(user_message)
                tool_used = 'Smart Agent'
                
                # Check if response contains image request
                if query_type == 'image' or 'image' in user_message.lower():
                    images = search_images(user_message, num_results=6)
            
        else:
            return Response({
                'success': False,
                'error': 'Invalid mode'
            }, status=400)
        
        return Response({
            'success': True,
            'response': response,
            'images': images,
            'tool_used': tool_used
        })
        
    except Exception as e:
        import traceback
        traceback.print_exc()
        return Response({
            'success': False,
            'error': str(e)
        }, status=500)


@api_view(['GET'])
def health(request):
    """Health check endpoint"""
    agent = get_agent()
    return Response({
        'status': 'ok',
        'agent_initialized': _initialized,
        'version': '2.0 - Pharaoh AI'
    })


def stream_response(message, mode='smart', query_type='smart'):
    """Generator function for streaming responses"""
    import time
    
    images = []
    
    try:
        # Get the full response first
        if mode == 'document' or query_type == 'document':
            full_response = document_search.run(message)
            tool_used = 'Document Search'
            
        elif mode == 'web' or query_type == 'web':
            full_response = web_search.run(message)
            tool_used = 'Web Search'
            
        elif mode == 'image' or query_type == 'image':
            images = search_images(message, num_results=8)
            if images:
                full_response = f"I found {len(images)} images related to '{message}'. Here are the results:"
            else:
                full_response = f"I couldn't find images for '{message}'. Please try a different search term."
            tool_used = 'Image Search'
            
        elif mode == 'smart':
            agent = get_agent()
            if not agent:
                full_response = web_search.run(message)
                tool_used = 'Web Search (Fallback)'
            else:
                full_response = agent.run(message)
                tool_used = 'Smart Agent'
                
                if query_type == 'image' or 'image' in message.lower():
                    images = search_images(message, num_results=6)
        else:
            full_response = "Invalid mode selected."
            tool_used = 'Error'
        
        # Stream the response character by character (or in chunks)
        # First send metadata
        yield f"data: {json.dumps({'type': 'meta', 'tool_used': tool_used})}\n\n"
        
        # Stream text in chunks for realistic typing effect
        chunk_size = 3  # Characters per chunk
        for i in range(0, len(full_response), chunk_size):
            chunk = full_response[i:i + chunk_size]
            yield f"data: {json.dumps({'type': 'text', 'content': chunk})}\n\n"
            time.sleep(0.02)  # Small delay for typing effect
        
        # Send images if any
        if images:
            yield f"data: {json.dumps({'type': 'images', 'images': images})}\n\n"
        
        # Send completion signal
        yield f"data: {json.dumps({'type': 'done'})}\n\n"
        
    except Exception as e:
        yield f"data: {json.dumps({'type': 'error', 'error': str(e)})}\n\n"


@csrf_exempt
def chat_stream(request):
    """
    Streaming chat endpoint using Server-Sent Events
    """
    if request.method != 'POST':
        return JsonResponse({'error': 'POST required'}, status=405)
    
    try:
        data = json.loads(request.body)
        user_message = data.get('message', '')
        mode = data.get('mode', 'smart')
        query_type = data.get('query_type', detect_query_type(user_message))
        
        if not user_message:
            return JsonResponse({'error': 'No message provided'}, status=400)
        
        response = StreamingHttpResponse(
            stream_response(user_message, mode, query_type),
            content_type='text/event-stream'
        )
        response['Cache-Control'] = 'no-cache'
        response['X-Accel-Buffering'] = 'no'
        return response
        
    except Exception as e:
        return JsonResponse({'error': str(e)}, status=500)


# ============== Notebook API Endpoints ==============

@api_view(['GET', 'POST'])
def notebook_items(request):
    """Get or save notebook items (stored in session for demo)"""
    if request.method == 'GET':
        items = request.session.get('notebook_items', [])
        return Response({'success': True, 'items': items})
    
    elif request.method == 'POST':
        try:
            data = json.loads(request.body)
            items = request.session.get('notebook_items', [])
            
            # Add new item with ID
            new_item = {
                'id': len(items) + 1,
                'title': data.get('title', 'Untitled'),
                'content': data.get('content', ''),
                'category': data.get('category', 'note'),
                'notes': data.get('notes', ''),
                'timestamp': data.get('timestamp', ''),
                'images': data.get('images', [])
            }
            items.append(new_item)
            request.session['notebook_items'] = items
            
            return Response({'success': True, 'item': new_item})
        except Exception as e:
            return Response({'success': False, 'error': str(e)}, status=400)


@api_view(['DELETE'])
def notebook_item_delete(request, item_id):
    """Delete a notebook item"""
    try:
        items = request.session.get('notebook_items', [])
        items = [item for item in items if item.get('id') != item_id]
        request.session['notebook_items'] = items
        return Response({'success': True})
    except Exception as e:
        return Response({'success': False, 'error': str(e)}, status=400)


@api_view(['GET'])
def notebook_stats(request):
    """Get notebook statistics"""
    items = request.session.get('notebook_items', [])
    questions = request.session.get('questions_asked', 0)
    sites = request.session.get('sites_visited', set())
    
    return Response({
        'success': True,
        'stats': {
            'questions_asked': questions,
            'sites_explored': len(sites) if isinstance(sites, (list, set)) else 0,
            'topics_learned': len(set(item.get('category') for item in items)),
            'items_saved': len(items)
        }
    })
