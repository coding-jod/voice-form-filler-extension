// Field Detection Utility
// Advanced algorithms for detecting and categorizing form fields

class FieldDetector {
  constructor() {
    this.fieldPatterns = {
      name: /name|full.?name|usuario|nom/i,
      firstName: /first.?name|fname|given.?name|prenom/i,
      lastName: /last.?name|lname|surname|family.?name|apellido/i,
      email: /email|e-mail|correo|mail/i,
      phone: /phone|tel|mobile|cell|telefono|movil/i,
      address: /address|street|addr|direccion|rue/i,
      city: /city|town|ciudad|ville/i,
      state: /state|province|region|estado|provincia/i,
      zipCode: /zip|postal|postcode|codigo.?postal/i,
      country: /country|nation|pais|pays/i,
      company: /company|organization|org|empresa|societe/i,
      message: /message|comment|note|description|mensaje|comentario/i
    };
  }

  /**
   * Analyze a form element and extract field information
   * @param {HTMLElement} formElement - The form element to analyze
   * @param {number} formIndex - Index of the form
   * @returns {Object} Form analysis result
   */
  analyzeForm(formElement, formIndex = 0) {
    const formData = {
      index: formIndex,
      element: formElement,
      action: formElement.action || window.location.href,
      method: formElement.method || 'POST',
      fields: []
    };

    // Find all input fields
    const inputs = this.findInputFields(formElement);
    
    inputs.forEach((input, fieldIndex) => {
      const fieldData = this.analyzeField(input, fieldIndex);
      if (fieldData) {
        formData.fields.push(fieldData);
      }
    });

    return formData;
  }

  /**
   * Find all input fields within a container
   * @param {HTMLElement} container - Container element
   * @returns {Array} Array of input elements
   */
  findInputFields(container) {
    const selectors = [
      'input[type="text"]',
      'input[type="email"]',
      'input[type="tel"]',
      'input[type="password"]',
      'input[type="number"]',
      'input[type="url"]',
      'input[type="search"]',
      'input:not([type])', // Default type is text
      'textarea',
      'select'
    ];

    const inputs = container.querySelectorAll(selectors.join(', '));
    
    // Filter out hidden, disabled, or readonly fields
    return Array.from(inputs).filter(input => {
      return !input.hidden && 
             !input.disabled && 
             !input.readOnly && 
             input.type !== 'hidden' &&
             this.isVisible(input);
    });
  }

  /**
   * Check if an element is visible
   * @param {HTMLElement} element - Element to check
   * @returns {boolean} True if visible
   */
  isVisible(element) {
    const style = window.getComputedStyle(element);
    return style.display !== 'none' && 
           style.visibility !== 'hidden' && 
           style.opacity !== '0';
  }

  /**
   * Analyze individual field
   * @param {HTMLElement} input - Input element
   * @param {number} index - Field index
   * @returns {Object} Field analysis result
   */
  analyzeField(input, index) {
    try {
      const fieldData = {
        index,
        element: input,
        type: input.type || input.tagName.toLowerCase(),
        name: input.name || input.id || `field_${index}`,
        id: input.id || null,
        placeholder: input.placeholder || null,
        label: this.findFieldLabel(input),
        required: input.required || false,
        value: input.value || '',
        selector: this.generateSelector(input),
        fieldType: this.categorizeField(input),
        confidence: 0
      };

      // Calculate confidence score
      fieldData.confidence = this.calculateConfidence(fieldData);

      return fieldData;
    } catch (error) {
      console.error('Error analyzing field:', error);
      return null;
    }
  }

  /**
   * Find label associated with input field
   * @param {HTMLElement} input - Input element
   * @returns {string|null} Label text
   */
  findFieldLabel(input) {
    // Method 1: Label with 'for' attribute
    if (input.id) {
      const label = document.querySelector(`label[for="${input.id}"]`);
      if (label) return label.textContent.trim();
    }

    // Method 2: Input wrapped in label
    const parentLabel = input.closest('label');
    if (parentLabel) return parentLabel.textContent.trim();

    // Method 3: Previous sibling label
    const prevSibling = input.previousElementSibling;
    if (prevSibling && prevSibling.tagName === 'LABEL') {
      return prevSibling.textContent.trim();
    }

    // Method 4: Look for nearby text
    const parent = input.parentElement;
    if (parent) {
      const textContent = this.extractNearbyText(parent, input);
      if (textContent) return textContent;
    }

    // Method 5: aria-label attribute
    if (input.getAttribute('aria-label')) {
      return input.getAttribute('aria-label');
    }

    return null;
  }

  /**
   * Extract nearby text that might be a label
   * @param {HTMLElement} parent - Parent element
   * @param {HTMLElement} input - Input element
   * @returns {string|null} Nearby text
   */
  extractNearbyText(parent, input) {
    const walker = document.createTreeWalker(
      parent,
      NodeFilter.SHOW_TEXT,
      null,
      false
    );

    const texts = [];
    let node;
    
    while (node = walker.nextNode()) {
      const text = node.textContent.trim();
      if (text && text.length > 0 && text.length < 100) {
        texts.push(text);
      }
    }

    // Return the first meaningful text
    return texts.find(text => text.length > 2) || null;
  }

  /**
   * Categorize field based on various attributes
   * @param {HTMLElement} input - Input element
   * @returns {string} Field category
   */
  categorizeField(input) {
    const name = (input.name || '').toLowerCase();
    const id = (input.id || '').toLowerCase();
    const placeholder = (input.placeholder || '').toLowerCase();
    const label = (this.findFieldLabel(input) || '').toLowerCase();
    const className = (input.className || '').toLowerCase();

    const allText = `${name} ${id} ${placeholder} ${label} ${className}`;

    // Check input type first
    if (input.type === 'email') return 'email';
    if (input.type === 'tel') return 'phone';
    if (input.type === 'password') return 'password';

    // Check against patterns
    for (const [fieldType, pattern] of Object.entries(this.fieldPatterns)) {
      if (pattern.test(allText)) {
        return fieldType;
      }
    }

    return 'text'; // Default category
  }

  /**
   * Calculate confidence score for field categorization
   * @param {Object} fieldData - Field data object
   * @returns {number} Confidence score (0-1)
   */
  calculateConfidence(fieldData) {
    let confidence = 0;

    // Type match gives high confidence
    if (fieldData.type === 'email' && fieldData.fieldType === 'email') confidence += 0.4;
    if (fieldData.type === 'tel' && fieldData.fieldType === 'phone') confidence += 0.4;

    // Label match
    if (fieldData.label) {
      const pattern = this.fieldPatterns[fieldData.fieldType];
      if (pattern && pattern.test(fieldData.label)) confidence += 0.3;
    }

    // Name/ID match
    const nameId = `${fieldData.name} ${fieldData.id}`.toLowerCase();
    const pattern = this.fieldPatterns[fieldData.fieldType];
    if (pattern && pattern.test(nameId)) confidence += 0.2;

    // Placeholder match
    if (fieldData.placeholder) {
      if (pattern && pattern.test(fieldData.placeholder)) confidence += 0.1;
    }

    return Math.min(confidence, 1.0);
  }

  /**
   * Generate CSS selector for element
   * @param {HTMLElement} element - Element to generate selector for
   * @returns {string} CSS selector
   */
  generateSelector(element) {
    // Prefer ID selector
    if (element.id) {
      return `#${element.id}`;
    }

    // Use name attribute
    if (element.name) {
      return `[name="${element.name}"]`;
    }

    // Generate selector based on tag and attributes
    let selector = element.tagName.toLowerCase();

    if (element.type) {
      selector += `[type="${element.type}"]`;
    }

    if (element.className) {
      const classes = element.className.split(' ').filter(c => c.trim());
      if (classes.length > 0) {
        selector += '.' + classes.slice(0, 2).join('.');
      }
    }

    return selector;
  }

  /**
   * Detect standalone fields (not in forms)
   * @returns {Array} Array of standalone field data
   */
  detectStandaloneFields() {
    const inputs = document.querySelectorAll('input, textarea, select');
    const standaloneFields = [];

    inputs.forEach((input, index) => {
      if (!input.closest('form') && input.type !== 'hidden') {
        const fieldData = this.analyzeField(input, index);
        if (fieldData) {
          standaloneFields.push(fieldData);
        }
      }
    });

    return standaloneFields;
  }
}

// Export for use in other modules
if (typeof module !== 'undefined' && module.exports) {
  module.exports = FieldDetector;
}
