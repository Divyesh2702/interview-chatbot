from django.db import models
from django.conf import settings


class Candidate(models.Model):
    """
    Stores structured candidate information extracted by the LLM.
    """
    full_name = models.CharField(max_length=255, blank=True, default='')
    age = models.IntegerField(null=True, blank=True)
    date_of_birth = models.CharField(max_length=50, blank=True, default='')
    email = models.EmailField(blank=True, default='')
    phone = models.CharField(max_length=30, blank=True, default='')
    education = models.CharField(max_length=500, blank=True, default='')
    passed_out_year = models.IntegerField(null=True, blank=True)
    years_of_experience = models.IntegerField(null=True, blank=True)
    current_company = models.CharField(max_length=255, blank=True, default='')
    current_job_title = models.CharField(max_length=255, blank=True, default='')
    skills = models.JSONField(default=list, blank=True)

    # Metadata
    raw_input = models.TextField(blank=True, default='', help_text='The original unstructured text')
    created_by = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name='candidates',
    )
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        db_table = 'candidates'
        ordering = ['-created_at']

    def __str__(self):
        return self.full_name or f'Candidate #{self.pk}'


class ChatSession(models.Model):
    """
    A chat session groups messages together. Linked to a user if logged in.
    """
    title = models.CharField(max_length=255, default='New Chat')
    user = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        null=True,
        blank=True,
        related_name='chat_sessions',
    )
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        db_table = 'chat_sessions'
        ordering = ['-updated_at']

    def __str__(self):
        return f'{self.title} ({self.pk})'


class ChatMessage(models.Model):
    """
    Individual message in a chat session.
    """
    ROLE_CHOICES = [
        ('user', 'User'),
        ('assistant', 'Assistant'),
    ]

    session = models.ForeignKey(
        ChatSession,
        on_delete=models.CASCADE,
        related_name='messages',
    )
    role = models.CharField(max_length=10, choices=ROLE_CHOICES)
    content = models.TextField()
    extracted_data = models.JSONField(null=True, blank=True, help_text='Structured candidate data if extracted')
    candidate = models.ForeignKey(
        Candidate,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name='messages',
    )
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        db_table = 'chat_messages'
        ordering = ['created_at']

    def __str__(self):
        return f'[{self.role}] {self.content[:50]}...'
