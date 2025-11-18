from django.contrib import admin
from .models import ChatMessage


@admin.register(ChatMessage)
class ChatMessageAdmin(admin.ModelAdmin):
    list_display = ['session_id', 'tool_used', 'timestamp']
    list_filter = ['tool_used', 'timestamp']
    search_fields = ['user_message', 'bot_response', 'session_id']
