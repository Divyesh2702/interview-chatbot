"""
LLM service — uses OpenAI GPT-3.5 to extract structured candidate
information from unstructured text.
"""

import json
import logging

from django.conf import settings
from openai import OpenAI

logger = logging.getLogger(__name__)

# System prompt for GPT-3.5
EXTRACTION_PROMPT = """You are an expert data extraction assistant for an interview management system.
Your task is to extract structured candidate information from unstructured text (resumes, bios, messages, etc.).

Extract the following fields. If a field is not found in the text, set it to null.

Fields to extract:
- full_name (string): The person's full name
- age (integer): The person's age
- date_of_birth (string): Date of birth in YYYY-MM-DD format if possible
- email (string): Email address
- phone (string): Phone number
- education (string): Highest education qualification (e.g., "B.Tech Computer Science from XYZ University")
- passed_out_year (integer): Year of graduation/passing out
- years_of_experience (integer): Total years of professional experience
- current_company (string): Current or most recent company name
- current_job_title (string): Current or most recent job title
- skills (list of strings): Technical and professional skills

IMPORTANT RULES:
1. Return ONLY valid JSON — no markdown, no explanation, no extra text.
2. If information is ambiguous, make your best inference.
3. For skills, extract individual skills as separate items in the list.
4. If the text mentions "5+ years" or "over 5 years", use 5 as years_of_experience.
5. If passed_out_year is mentioned as "2019 batch" or "graduated in 2019", extract 2019.

Respond with a JSON object in this exact format:
{
    "full_name": "...",
    "age": null,
    "date_of_birth": null,
    "email": "...",
    "phone": "...",
    "education": "...",
    "passed_out_year": null,
    "years_of_experience": null,
    "current_company": "...",
    "current_job_title": "...",
    "skills": ["...", "..."]
}"""


def extract_candidate_info(text: str) -> dict:
    """
    Send unstructured text to GPT-3.5 and get structured candidate data back.
    
    Args:
        text: Raw unstructured text containing candidate information
    
    Returns:
        Dictionary with extracted candidate fields
    
    Raises:
        Exception: If the API call fails or response is invalid
    """
    api_key = settings.OPENAI_API_KEY
    
    if not api_key:
        logger.warning("No OpenAI API key configured — using mock extraction")
        return _mock_extraction(text)
    
    try:
        client = OpenAI(api_key=api_key)
        
        response = client.chat.completions.create(
            model="gpt-3.5-turbo",
            messages=[
                {"role": "system", "content": EXTRACTION_PROMPT},
                {"role": "user", "content": f"Extract candidate information from the following text:\n\n{text}"},
            ],
            temperature=0.1,  # Low temperature for consistent extraction
            max_tokens=1000,
        )
        
        raw_response = response.choices[0].message.content.strip()
        
        # Clean up response — remove markdown code fences if present
        if raw_response.startswith('```'):
            raw_response = raw_response.split('\n', 1)[1]
            if raw_response.endswith('```'):
                raw_response = raw_response[:-3].strip()
        
        extracted = json.loads(raw_response)
        return _validate_extraction(extracted)
        
    except json.JSONDecodeError as e:
        logger.error(f"Failed to parse LLM response as JSON: {e}")
        raise ValueError("The AI returned an invalid response. Please try again.")
    except Exception as e:
        logger.error(f"OpenAI API error: {e}")
        raise


def _validate_extraction(data: dict) -> dict:
    """
    Validate and clean the extracted data.
    Ensures all expected fields exist and have correct types.
    """
    expected_fields = {
        'full_name': str,
        'age': (int, type(None)),
        'date_of_birth': (str, type(None)),
        'email': str,
        'phone': str,
        'education': str,
        'passed_out_year': (int, type(None)),
        'years_of_experience': (int, type(None)),
        'current_company': str,
        'current_job_title': str,
        'skills': list,
    }
    
    validated = {}
    for field, field_type in expected_fields.items():
        value = data.get(field)
        if value is None:
            validated[field] = [] if field_type == list else ('' if field_type == str else None)
        else:
            validated[field] = value
    
    return validated


def _mock_extraction(text: str) -> dict:
    """
    Enhanced mock extraction for development without an API key.
    Uses regex patterns to extract structured data from natural language.
    """
    import re
    
    result = {
        'full_name': '',
        'age': None,
        'date_of_birth': None,
        'email': '',
        'phone': '',
        'education': '',
        'passed_out_year': None,
        'years_of_experience': None,
        'current_company': '',
        'current_job_title': '',
        'skills': [],
    }
    
    # Try to find name — common patterns:
    # "Name: John Doe", "name is John Doe", or first capitalized words
    name_match = re.search(
        r'(?:name\s*(?:is|:)\s*)([A-Z][a-z]+(?:\s+[A-Z][a-z]+)*)',
        text, re.IGNORECASE
    )
    if not name_match:
        # Try: leading capitalized name (e.g., "Rahul Sharma, age 28...")
        name_match = re.match(r'^([A-Z][a-z]+(?:\s+[A-Z][a-z]+)+)', text.strip())
    if name_match:
        result['full_name'] = name_match.group(1).strip()
    
    # Try to find email
    email_match = re.search(r'[\w.+-]+@[\w-]+\.[\w.-]+', text)
    if email_match:
        result['email'] = email_match.group()
    
    # Try to find phone
    phone_match = re.search(r'(?:phone|ph|mobile|contact|cell)?\s*:?\s*([\+]?[\d][\d\s\-\(\)]{9,14})', text, re.IGNORECASE)
    if phone_match:
        result['phone'] = phone_match.group(1).strip()
    elif re.search(r'\+\d{1,3}\s*\d[\d\s\-]{8,}', text):
        result['phone'] = re.search(r'\+\d{1,3}\s*\d[\d\s\-]{8,}', text).group().strip()
    
    # Try to find age
    age_match = re.search(r'(?:age|aged)\s*:?\s*(\d{1,2})', text, re.IGNORECASE)
    if age_match:
        result['age'] = int(age_match.group(1))
    
    # Try to find date of birth
    dob_match = re.search(
        r'(?:born|dob|date\s*of\s*birth|birth\s*date)\s*(?:on|:)?\s*(\d{1,2}[\s/-]\w+[\s/-]\d{4}|\d{4}[\s/-]\d{2}[\s/-]\d{2}|\w+\s+\d{1,2},?\s+\d{4}|\d{1,2}(?:st|nd|rd|th)?\s+\w+\s+\d{4})',
        text, re.IGNORECASE
    )
    if dob_match:
        result['date_of_birth'] = dob_match.group(1).strip()
    
    # Try to find years of experience
    exp_match = re.search(r'(\d+)\+?\s*(?:years?|yrs?)\s*(?:of\s*)?(?:experience|exp)', text, re.IGNORECASE)
    if exp_match:
        result['years_of_experience'] = int(exp_match.group(1))
    
    # Try to find graduation/passed out year
    year_match = re.search(r'(?:batch|graduated|passed\s*out|class\s*of)\s*(?:in|:)?\s*(\d{4})', text, re.IGNORECASE)
    if year_match:
        result['passed_out_year'] = int(year_match.group(1))
    
    # Try to find education
    edu_match = re.search(
        r'((?:B\.?Tech|M\.?Tech|B\.?E|M\.?E|B\.?Sc|M\.?Sc|B\.?A|M\.?A|MBA|BBA|BCA|MCA|Ph\.?D|B\.?Com|M\.?Com)[\w\s.]*?(?:from\s+[\w\s]+?)?)(?=\s*(?:graduated|batch|passed|class|,|\.\s|$|\d{4}))',
        text, re.IGNORECASE
    )
    if edu_match:
        result['education'] = edu_match.group(1).strip().rstrip(',')
    
    # Try to find current company
    company_match = re.search(
        r'(?:currently|works?|working)\s*(?:at|in|for|with)\s+([A-Z][\w\s&.]+?)(?:,|\.|$|\s+as\s|\s+skills)',
        text, re.IGNORECASE
    )
    if company_match:
        result['current_company'] = company_match.group(1).strip().rstrip(',.')
    
    # Try to find job title
    title_match = re.search(
        r'(?:currently|works?\s+as|position|role|designation|title)\s*:?\s*([\w\s]+?(?:Developer|Engineer|Designer|Manager|Lead|Analyst|Architect|Consultant|Director|VP|CTO|CEO|Intern|Associate|Specialist))',
        text, re.IGNORECASE
    )
    if title_match:
        result['current_job_title'] = title_match.group(1).strip()
    
    # Try to find skills
    skills_match = re.search(r'(?:skills?|technologies|tech\s*stack)\s*:?\s*(.+?)(?:\.|$)', text, re.IGNORECASE)
    if skills_match:
        raw_skills = skills_match.group(1)
        skills = [s.strip() for s in re.split(r'[,;|]|\band\b', raw_skills) if s.strip() and len(s.strip()) < 50]
        result['skills'] = skills
    
    return result


def generate_summary(extracted_data: dict) -> str:
    """
    Generate a human-readable summary of the extracted candidate data.
    """
    parts = []
    
    if extracted_data.get('full_name'):
        parts.append(f"**Name:** {extracted_data['full_name']}")
    if extracted_data.get('age'):
        parts.append(f"**Age:** {extracted_data['age']}")
    if extracted_data.get('date_of_birth'):
        parts.append(f"**Date of Birth:** {extracted_data['date_of_birth']}")
    if extracted_data.get('email'):
        parts.append(f"**Email:** {extracted_data['email']}")
    if extracted_data.get('phone'):
        parts.append(f"**Phone:** {extracted_data['phone']}")
    if extracted_data.get('education'):
        parts.append(f"**Education:** {extracted_data['education']}")
    if extracted_data.get('passed_out_year'):
        parts.append(f"**Passed Out Year:** {extracted_data['passed_out_year']}")
    if extracted_data.get('years_of_experience'):
        parts.append(f"**Experience:** {extracted_data['years_of_experience']} years")
    if extracted_data.get('current_company'):
        parts.append(f"**Company:** {extracted_data['current_company']}")
    if extracted_data.get('current_job_title'):
        parts.append(f"**Job Title:** {extracted_data['current_job_title']}")
    if extracted_data.get('skills'):
        parts.append(f"**Skills:** {', '.join(extracted_data['skills'])}")
    
    if not parts:
        return "I couldn't extract any candidate information from the provided text. Could you provide more details?"
    
    summary = "Here's what I extracted:\n\n" + "\n".join(parts)
    return summary
