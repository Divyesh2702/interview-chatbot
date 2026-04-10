from django.contrib import admin
from .models import Candidate, ChatSession, ChatMessage


@admin.register(Candidate)
class CandidateAdmin(admin.ModelAdmin):
    list_display = ('id', 'full_name', 'email', 'years_of_experience', 'current_company', 'created_at')
    search_fields = ('full_name', 'email', 'current_company', 'skills')
    list_filter = ('years_of_experience', 'passed_out_year', 'created_at')
    readonly_fields = ('raw_input', 'created_at', 'updated_at')


@admin.register(ChatSession)
class ChatSessionAdmin(admin.ModelAdmin):
    list_display = ('id', 'title', 'user', 'created_at', 'updated_at')
    search_fields = ('title',)
    list_filter = ('created_at',)


@admin.register(ChatMessage)
class ChatMessageAdmin(admin.ModelAdmin):
    list_display = ('id', 'session', 'role', 'short_content', 'created_at')
    list_filter = ('role', 'created_at')

    def short_content(self, obj):
        return obj.content[:80] + '...' if len(obj.content) > 80 else obj.content
    short_content.short_description = 'Content'
