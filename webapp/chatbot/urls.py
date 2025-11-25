"""
URL Configuration for chatbot app - Pharaoh AI Tour Guide
"""
from django.urls import path
from . import views

urlpatterns = [
    # Page routes
    path('', views.index, name='index'),
    path('chat/', views.chat_page, name='chat_page'),
    path('explore/', views.explore, name='explore'),
    path('virtual-tour/', views.virtual_tour, name='virtual_tour'),
    path('notebook/', views.notebook, name='notebook'),
    
    # API routes
    path('api/chat/', views.chat, name='chat'),
    path('api/chat/stream/', views.chat_stream, name='chat_stream'),
    path('api/health/', views.health, name='health'),
    path('api/notebook/', views.notebook_items, name='notebook_items'),
    path('api/notebook/<int:item_id>/', views.notebook_item_delete, name='notebook_item_delete'),
    path('api/notebook/stats/', views.notebook_stats, name='notebook_stats'),
]
