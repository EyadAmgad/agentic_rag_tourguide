"""
Image Search Tool using SerpAPI
Provides image search functionality for the Egyptian Legacy Tour Guide
"""
from langchain.tools import tool
import os

# Try to import SerpAPI
try:
    from serpapi import GoogleSearch
    SERPAPI_AVAILABLE = True
except ImportError:
    SERPAPI_AVAILABLE = False
    print("Warning: serpapi not installed. Image search will be limited.")


def search_images(query: str, num_results: int = 5) -> list:
    """
    Searches for relevant images using SerpAPI Google Images.
    Returns structured image data.
    
    Args:
        query: The image search query
        num_results: Number of images to return (default 5)
        
    Returns:
        List of dictionaries with image data {title, url, thumbnail, source}
    """
    if not SERPAPI_AVAILABLE:
        return []
    
    try:
        # Get API key from environment
        api_key = os.getenv("SERPAPI_API_KEY")
        
        if not api_key:
            print("Warning: SERPAPI_API_KEY not found in environment")
            return []
        
        # Search using SerpAPI
        params = {
            "engine": "google_images",
            "q": query + " Egypt",  # Append Egypt for more relevant results
            "api_key": api_key,
            "num": num_results,
            "safe": "active"
        }
        
        search = GoogleSearch(params)
        results = search.get_dict()
        
        if "images_results" in results and results["images_results"]:
            images = []
            for img in results["images_results"][:num_results]:
                images.append({
                    "title": img.get("title", "Egypt Image"),
                    "url": img.get("original", img.get("thumbnail", "")),
                    "thumbnail": img.get("thumbnail", ""),
                    "source": img.get("source", ""),
                    "link": img.get("link", "")
                })
            return images
        
        return []
        
    except Exception as e:
        print(f"Image search error: {e}")
        return []


@tool
def image_search(query: str) -> str:
    """
    Searches for relevant images using SerpAPI Google Images.
    Use this when you need to find images that illustrate concepts or topics.
    
    Args:
        query: The image search query
        
    Returns:
        List of image URLs with descriptions
    """
    images = search_images(query)
    
    if not images:
        return f"No images found for: {query}. Please check SERPAPI_API_KEY is set."
    
    result = f"Found {len(images)} images for '{query}':\n\n"
    for i, img in enumerate(images, 1):
        result += f"{i}. {img['title']}\n"
        result += f"   URL: {img['url']}\n"
        result += f"   Source: {img['source']}\n\n"
    
    return result
