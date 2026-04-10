from rest_framework import serializers
from .models import Candidate, ChatSession, ChatMessage


class CandidateSerializer(serializers.ModelSerializer):
    """Serializer for the Candidate model."""
    class Meta:
        model = Candidate
        fields = (
            'id', 'full_name', 'age', 'date_of_birth', 'email', 'phone',
            'education', 'passed_out_year', 'years_of_experience',
            'current_company', 'current_job_title', 'skills',
            'raw_input', 'created_at', 'updated_at',
        )
        read_only_fields = ('id', 'created_at', 'updated_at')


class ChatMessageSerializer(serializers.ModelSerializer):
    """Serializer for individual chat messages."""
    class Meta:
        model = ChatMessage
        fields = ('id', 'role', 'content', 'extracted_data', 'candidate', 'created_at')
        read_only_fields = ('id', 'created_at')


class ChatSessionSerializer(serializers.ModelSerializer):
    """Serializer for chat sessions with nested messages."""
    messages = ChatMessageSerializer(many=True, read_only=True)
    message_count = serializers.SerializerMethodField()

    class Meta:
        model = ChatSession
        fields = ('id', 'title', 'messages', 'message_count', 'created_at', 'updated_at')
        read_only_fields = ('id', 'created_at', 'updated_at')

    def get_message_count(self, obj):
        return obj.messages.count()


class ChatSessionListSerializer(serializers.ModelSerializer):
    """Lightweight serializer for listing sessions (without full messages)."""
    message_count = serializers.SerializerMethodField()

    class Meta:
        model = ChatSession
        fields = ('id', 'title', 'message_count', 'created_at', 'updated_at')

    def get_message_count(self, obj):
        return obj.messages.count()


class ChatInputSerializer(serializers.Serializer):
    """Serializer for chat input — either text or file."""
    message = serializers.CharField(required=False, allow_blank=True)
    file = serializers.FileField(required=False)
    session_id = serializers.IntegerField(required=False)

    def validate(self, data):
        if not data.get('message') and not data.get('file'):
            raise serializers.ValidationError(
                'Either a message or a file must be provided.'
            )
        return data

    def validate_file(self, value):
        if value:
            allowed_extensions = ['.pdf', '.docx', '.txt']
            ext = '.' + value.name.split('.')[-1].lower()
            if ext not in allowed_extensions:
                raise serializers.ValidationError(
                    f'Unsupported file type. Allowed: {", ".join(allowed_extensions)}'
                )
            # 10 MB limit
            if value.size > 10 * 1024 * 1024:
                raise serializers.ValidationError('File size must be under 10 MB.')
        return value
