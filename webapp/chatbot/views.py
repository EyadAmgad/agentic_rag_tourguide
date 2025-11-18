"""
Views for the chatbot app
"""
import sys
import os
from django.shortcuts import render
from django.http import JsonResponse
from django.views.decorators.csrf import csrf_exempt
from rest_framework.decorators import api_view
from rest_framework.response import Response
import json

# Add src to path to access RAG components
BASE_DIR = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
sys.path.insert(0, os.path.join(BASE_DIR, 'src'))

from agents.agent_graph import AgenticRAGBuilder
from agents.tools.document_search_tool import document_search
from agents.tools.web_search_tool import web_search
from agents.tools.image_search_tool import image_search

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


def index(request):
    """Main chatbot page"""
    return render(request, 'chatbot/index.html')


@api_view(['POST'])
def chat(request):
    """
    Handle chat messages
    Expected JSON: {"message": "user message", "mode": "smart|document|web|image"}
    """
    try:
        data = json.loads(request.body)
        user_message = data.get('message', '')
        mode = data.get('mode', 'smart')
        
        if not user_message:
            return Response({'error': 'No message provided'}, status=400)
        
        # Process based on mode
        if mode == 'document':
            response = document_search.run(user_message)
            tool_used = 'Document Search'
            
        elif mode == 'web':
            response = web_search.run(user_message)
            tool_used = 'Web Search'
            
        elif mode == 'image':
            response = image_search.run(user_message)
            tool_used = 'Image Search'
            
        elif mode == 'smart':
            agent = get_agent()
            if not agent:
                return Response({'error': 'Agent not initialized. Make sure vectorstore is built.'}, status=500)
            response = agent.run(user_message)
            tool_used = 'Smart Agent'
            
        else:
            return Response({'error': 'Invalid mode'}, status=400)
        
        return Response({
            'response': response,
            'tool_used': tool_used
        })
        
    except Exception as e:
        return Response({'error': str(e)}, status=500)


@api_view(['GET'])
def health(request):
    """Health check endpoint"""
    agent = get_agent()
    return Response({
        'status': 'ok',
        'agent_initialized': _initialized
    })
