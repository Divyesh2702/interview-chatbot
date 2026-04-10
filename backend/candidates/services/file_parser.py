"""
File parser service — extracts plain text from PDF, DOCX, and TXT files.
"""

import io
from PyPDF2 import PdfReader
from docx import Document


def parse_file(uploaded_file) -> str:
    """
    Parse an uploaded file and return its text content.
    
    Supports:
        - .pdf (via PyPDF2)
        - .docx (via python-docx)
        - .txt (direct read)
    
    Args:
        uploaded_file: Django UploadedFile object
    
    Returns:
        Extracted text as a string
    
    Raises:
        ValueError: If the file type is not supported
    """
    filename = uploaded_file.name.lower()
    
    if filename.endswith('.pdf'):
        return _parse_pdf(uploaded_file)
    elif filename.endswith('.docx'):
        return _parse_docx(uploaded_file)
    elif filename.endswith('.txt'):
        return _parse_txt(uploaded_file)
    else:
        raise ValueError(
            f"Unsupported file type: {filename.split('.')[-1]}. "
            "Supported formats: PDF, DOCX, TXT."
        )


def _parse_pdf(file) -> str:
    """Extract text from a PDF file."""
    reader = PdfReader(io.BytesIO(file.read()))
    text_parts = []
    for page in reader.pages:
        page_text = page.extract_text()
        if page_text:
            text_parts.append(page_text)
    return '\n'.join(text_parts).strip()


def _parse_docx(file) -> str:
    """Extract text from a DOCX file."""
    doc = Document(io.BytesIO(file.read()))
    text_parts = []
    for paragraph in doc.paragraphs:
        if paragraph.text.strip():
            text_parts.append(paragraph.text)
    # Also extract text from tables
    for table in doc.tables:
        for row in table.rows:
            row_text = ' | '.join(cell.text.strip() for cell in row.cells if cell.text.strip())
            if row_text:
                text_parts.append(row_text)
    return '\n'.join(text_parts).strip()


def _parse_txt(file) -> str:
    """Read text from a TXT file."""
    content = file.read()
    if isinstance(content, bytes):
        content = content.decode('utf-8', errors='replace')
    return content.strip()
