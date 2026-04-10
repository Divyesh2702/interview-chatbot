import logging

from rest_framework import generics, permissions, status
from rest_framework.parsers import MultiPartParser, FormParser, JSONParser
from rest_framework.response import Response
from rest_framework.views import APIView

from .models import Candidate, ChatSession, ChatMessage
from .serializers import (
    CandidateSerializer,
    ChatSessionSerializer,
    ChatSessionListSerializer,
    ChatInputSerializer,
)
from .services.file_parser import parse_file
from .services.llm_service import extract_candidate_info, generate_summary

logger = logging.getLogger(__name__)


class ChatView(APIView):
    """
    Main chat endpoint.
    
    POST: Send text or upload a file to extract candidate information.
    Accepts multipart/form-data (for file uploads) or JSON (for text only).
    """
    parser_classes = [MultiPartParser, FormParser, JSONParser]
    permission_classes = [permissions.AllowAny]

    def post(self, request):
        serializer = ChatInputSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)

        message_text = serializer.validated_data.get('message', '')
        uploaded_file = serializer.validated_data.get('file')
        session_id = serializer.validated_data.get('session_id')

        # Get or create chat session
        session = self._get_or_create_session(request, session_id)

        # If a file was uploaded, parse it to get text
        file_name = None
        if uploaded_file:
            try:
                file_text = parse_file(uploaded_file)
                file_name = uploaded_file.name
                # Combine with any additional text message
                if message_text:
                    text_to_process = f"{message_text}\n\n--- File Content ({file_name}) ---\n{file_text}"
                else:
                    text_to_process = file_text
            except ValueError as e:
                return Response(
                    {'error': str(e)},
                    status=status.HTTP_400_BAD_REQUEST,
                )
        else:
            text_to_process = message_text

        if not text_to_process.strip():
            return Response(
                {'error': 'No text content to process.'},
                status=status.HTTP_400_BAD_REQUEST,
            )

        # Save user message
        user_display = message_text or f"[Uploaded file: {file_name}]"
        user_msg = ChatMessage.objects.create(
            session=session,
            role='user',
            content=user_display,
        )

        # Extract candidate info via LLM
        try:
            extracted_data = extract_candidate_info(text_to_process)
        except Exception as e:
            logger.error(f"Extraction failed: {e}")
            error_response = f"Sorry, I encountered an error while processing: {str(e)}"
            ChatMessage.objects.create(
                session=session,
                role='assistant',
                content=error_response,
            )
            return Response({
                'session_id': session.id,
                'user_message': user_display,
                'assistant_message': error_response,
                'extracted_data': None,
                'candidate_id': None,
            })

        # Save candidate to database
        # Use `or ''` to convert None to empty string for CharField fields
        candidate = Candidate.objects.create(
            full_name=extracted_data.get('full_name') or '',
            age=extracted_data.get('age'),
            date_of_birth=extracted_data.get('date_of_birth') or '',
            email=extracted_data.get('email') or '',
            phone=extracted_data.get('phone') or '',
            education=extracted_data.get('education') or '',
            passed_out_year=extracted_data.get('passed_out_year'),
            years_of_experience=extracted_data.get('years_of_experience'),
            current_company=extracted_data.get('current_company') or '',
            current_job_title=extracted_data.get('current_job_title') or '',
            skills=extracted_data.get('skills') or [],
            raw_input=text_to_process,
            created_by=request.user if request.user.is_authenticated else None,
        )

        # Generate assistant response
        summary = generate_summary(extracted_data)
        assistant_msg = ChatMessage.objects.create(
            session=session,
            role='assistant',
            content=summary,
            extracted_data=extracted_data,
            candidate=candidate,
        )

        # Update session title based on candidate name
        if extracted_data.get('full_name') and session.title == 'New Chat':
            session.title = f"Extraction: {extracted_data['full_name']}"
            session.save()

        return Response({
            'session_id': session.id,
            'user_message': user_display,
            'assistant_message': summary,
            'extracted_data': extracted_data,
            'candidate_id': candidate.id,
        })

    def _get_or_create_session(self, request, session_id=None):
        """Get an existing session or create a new one."""
        user = request.user if request.user.is_authenticated else None

        if session_id:
            try:
                session = ChatSession.objects.get(id=session_id)
                # Verify ownership if user is logged in
                if user and session.user and session.user != user:
                    pass  # Allow access for now — could add strict checks
                return session
            except ChatSession.DoesNotExist:
                pass

        return ChatSession.objects.create(user=user)


class CandidateListView(generics.ListAPIView):
    """List all extracted candidates."""
    serializer_class = CandidateSerializer
    permission_classes = [permissions.AllowAny]

    def get_queryset(self):
        queryset = Candidate.objects.all()
        if self.request.user.is_authenticated:
            queryset = queryset.filter(created_by=self.request.user)
        return queryset


class CandidateDetailView(generics.RetrieveAPIView):
    """Get details of a single candidate."""
    serializer_class = CandidateSerializer
    permission_classes = [permissions.AllowAny]
    queryset = Candidate.objects.all()


class ChatSessionListView(generics.ListAPIView):
    """List all chat sessions for the authenticated user."""
    serializer_class = ChatSessionListSerializer
    permission_classes = [permissions.IsAuthenticated]

    def get_queryset(self):
        return ChatSession.objects.filter(user=self.request.user)


class ChatSessionDetailView(generics.RetrieveAPIView):
    """Get a specific chat session with all messages."""
    serializer_class = ChatSessionSerializer
    permission_classes = [permissions.IsAuthenticated]

    def get_queryset(self):
        return ChatSession.objects.filter(user=self.request.user)
