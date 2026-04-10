from django.urls import path
from . import views

urlpatterns = [
    # Chat
    path('chat/', views.ChatView.as_view(), name='chat'),
    path('chat/sessions/', views.ChatSessionListView.as_view(), name='chat-sessions'),
    path('chat/sessions/<int:pk>/', views.ChatSessionDetailView.as_view(), name='chat-session-detail'),
    # Candidates
    path('candidates/', views.CandidateListView.as_view(), name='candidate-list'),
    path('candidates/<int:pk>/', views.CandidateDetailView.as_view(), name='candidate-detail'),
]
