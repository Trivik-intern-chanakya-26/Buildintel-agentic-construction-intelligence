import re

def safe_number(value):
    """Safely convert a value to float, handling commas and spaces."""
    if value is None:
        return 0.0
    try:
        if isinstance(value, str):
            # Trim spaces, remove commas
            clean_val = value.strip().replace(',', '')
            if clean_val == "" or clean_val == "-" or clean_val.lower() == "na":
                return 0.0
            # Remove any non-numeric characters except . and -
            clean_val = re.sub(r'[^\d.-]', '', clean_val)
            return float(clean_val) if clean_val else 0.0
        return float(value)
    except (ValueError, TypeError):
        return 0.0

def normalize_status(status):
    """Normalize status strings to lowercase slugs."""
    if not status or not isinstance(status, str):
        return "unknown"
    
    status = status.strip().lower()
    if 'complete' in status or 'done' in status or 'closed' in status:
        return "completed"
    if 'ongoing' in status or 'active' in status or 'running' in status or 'on going' in status:
        return "ongoing"
    if 'yet to start' in status or 'pending' in status or 'future' in status:
        return "yet_to_start"
    if 'delay' in status or 'risk' in status or 'hold' in status:
        return "delayed"
    
    return status.replace(" ", "_")
