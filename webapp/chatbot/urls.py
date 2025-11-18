"""
URL Configuration for chatbot app
"""
from django.urls import path
from . import views

urlpatterns = [
    path('', views.index, name='index'),
    path('api/chat/', views.chat, name='chat'),
    path('api/health/', views.health, name='health'),
]
