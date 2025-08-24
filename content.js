// Content script for Voice Form Filler Extension
// Handles DOM manipulation, form detection, and field filling

// Mark as injected to prevent duplicate injection
window.voiceFormFillerInjected = true;

class VoiceFormFillerContent {
  constructor() {
    this.detectedForms = [];
    this.isActive = false;
    this.highlightedFields = [];
    
    this.init();
  }

  init() {
    console.log('Voice Form Filler content script loaded');
    
    // Set up message listener
    chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
      this.handleMessage(message, sender, sendResponse);
      return true; // Keep message channel open
    });

    // Auto-detect forms on page load
    if (document.readyState === 'loading') {
      document.addEventListener('DOMContentLoaded', () => {
        this.detectForms();
      });
    } else {
      this.detectForms();
    }

    // Watch for dynamic form additions
    this.observeFormChanges();
  }

  handleMessage(message, sender, sendResponse) {
    console.log('Content script received message:', message.type);
    
    switch (message.type) {
      case 'ANALYZE_FORMS_REQUEST':
        this.analyzeForms(sendResponse);
        break;
        
      case 'FILL_FORM_REQUEST':
        this.fillForm(message.data, sendResponse);
        break;
        
      case 'HIGHLIGHT_FIELDS':
        this.highlightFields(message.data, sendResponse);
        break;
        
      case 'CLEAR_HIGHLIGHTS':
        this.clearHighlights(sendResponse);
        break;
        
      default:
        console.log('Unknown message type:', message.type);
        sendResponse({ success: false, error: 'Unknown message type' });
    }
  }

  detectForms() {
    try {
      this.detectedForms = [];
      
      // Find all forms on the page
      const forms = document.querySelectorAll('form');
      
      // Also look for form-like structures without <form> tags
      const formLikeContainers = document.querySelectorAll(
        '[role="form"], .form, .contact-form, .signup-form, .login-form'
      );

      // Process actual forms
      forms.forEach((form, index) => {
        const formData = this.analyzeFormStructure(form, index, 'form');
        if (formData.fields.length > 0) {
          this.detectedForms.push(formData);
        }
      });

      // Process form-like containers
      formLikeContainers.forEach((container, index) => {
        if (!container.closest('form')) { // Skip if already inside a form
          const formData = this.analyzeFormStructure(container, index, 'container');
          if (formData.fields.length > 0) {
            this.detectedForms.push(formData);
          }
        }
      });

      // If no forms found, look for standalone input fields
      if (this.detectedForms.length === 0) {
        this.detectStandaloneFields();
      }

      console.log(`Detected ${this.detectedForms.length} forms:`, this.detectedForms);
      
    } catch (error) {
      console.error('Error detecting forms:', error);
    }
  }

  analyzeFormStructure(formElement, index, type) {
    const formData = {
      index,
      type,
      element: formElement,
      action: formElement.action || window.location.href,
      method: formElement.method || 'POST',
      fields: []
    };

    // Find all input fields within the form
    const inputSelectors = [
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

    const inputs = formElement.querySelectorAll(inputSelectors.join(', '));

    inputs.forEach((input, fieldIndex) => {
      // Skip hidden, disabled, or readonly fields
      if (input.type === 'hidden' || input.disabled || input.readOnly) {
        return;
      }

      const fieldData = this.analyzeField(input, fieldIndex);
      if (fieldData) {
        formData.fields.push(fieldData);
      }
    });

    return formData;
  }

  analyzeField(input, index) {
    try {
      const fieldData = {
        index,
        element: input,
        type: input.type || input.tagName.toLowerCase(),
        name: input.name || input.id || `field_${index}`,
        id: input.id || null,
        placeholder: input.placeholder || null,
        label: null,
        required: input.required || false,
        value: input.value || '',
        selector: this.generateSelector(input),
        fieldType: this.categorizeField(input)
      };

      // Find associated label
      fieldData.label = this.findFieldLabel(input);

      return fieldData;
    } catch (error) {
      console.error('Error analyzing field:', error);
      return null;
    }
  }

  findFieldLabel(input) {
    // Try different methods to find the label
    let label = null;

    // Method 1: Label with 'for' attribute
    if (input.id) {
      label = document.querySelector(`label[for="${input.id}"]`);
    }

    // Method 2: Input wrapped in label
    if (!label) {
      label = input.closest('label');
    }

    // Method 3: Previous sibling label
    if (!label) {
      const prevSibling = input.previousElementSibling;
      if (prevSibling && prevSibling.tagName === 'LABEL') {
        label = prevSibling;
      }
    }

    // Method 4: Look for nearby text that might be a label
    if (!label) {
      const parent = input.parentElement;
      const textNodes = this.getTextContent(parent);
      if (textNodes.length > 0) {
        return textNodes[0].trim();
      }
    }

    return label ? label.textContent.trim() : null;
  }

  getTextContent(element) {
    const texts = [];
    const walker = document.createTreeWalker(
      element,
      NodeFilter.SHOW_TEXT,
      null,
      false
    );

    let node;
    while (node = walker.nextNode()) {
      const text = node.textContent.trim();
      if (text && text.length > 0) {
        texts.push(text);
      }
    }

    return texts;
  }

  categorizeField(input) {
    const name = (input.name || '').toLowerCase();
    const id = (input.id || '').toLowerCase();
    const placeholder = (input.placeholder || '').toLowerCase();
    const label = this.findFieldLabel(input) || '';
    const labelLower = label.toLowerCase();

    const allText = `${name} ${id} ${placeholder} ${labelLower}`;

    // Categorize based on common patterns
    if (input.type === 'email' || /email|e-mail/.test(allText)) {
      return 'email';
    }
    
    if (input.type === 'tel' || /phone|tel|mobile|cell/.test(allText)) {
      return 'phone';
    }
    
    if (/name|full.?name/.test(allText)) {
      return 'name';
    }
    
    if (/first.?name|fname|given.?name/.test(allText)) {
      return 'firstName';
    }
    
    if (/last.?name|lname|surname|family.?name/.test(allText)) {
      return 'lastName';
    }
    
    if (/address|street|addr/.test(allText)) {
      return 'address';
    }
    
    if (/city|town/.test(allText)) {
      return 'city';
    }
    
    if (/state|province|region/.test(allText)) {
      return 'state';
    }
    
    if (/zip|postal|postcode/.test(allText)) {
      return 'zipCode';
    }
    
    if (/country/.test(allText)) {
      return 'country';
    }
    
    if (/company|organization|org/.test(allText)) {
      return 'company';
    }
    
    if (/message|comment|note|description/.test(allText)) {
      return 'message';
    }

    return 'text'; // Default category
  }

  generateSelector(element) {
    // Generate a reliable CSS selector for the element
    if (element.id) {
      return `#${element.id}`;
    }
    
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
        selector += '.' + classes.join('.');
      }
    }
    
    return selector;
  }

  detectStandaloneFields() {
    // Look for input fields that might not be in forms
    const inputs = document.querySelectorAll('input, textarea, select');
    
    if (inputs.length > 0) {
      const standaloneForm = {
        index: 0,
        type: 'standalone',
        element: document.body,
        action: window.location.href,
        method: 'POST',
        fields: []
      };

      inputs.forEach((input, index) => {
        if (!input.closest('form') && input.type !== 'hidden') {
          const fieldData = this.analyzeField(input, index);
          if (fieldData) {
            standaloneForm.fields.push(fieldData);
          }
        }
      });

      if (standaloneForm.fields.length > 0) {
        this.detectedForms.push(standaloneForm);
      }
    }
  }

  observeFormChanges() {
    // Watch for dynamically added forms
    const observer = new MutationObserver((mutations) => {
      let shouldRedetect = false;
      
      mutations.forEach((mutation) => {
        mutation.addedNodes.forEach((node) => {
          if (node.nodeType === Node.ELEMENT_NODE) {
            if (node.tagName === 'FORM' || 
                node.querySelector('form, input, textarea, select')) {
              shouldRedetect = true;
            }
          }
        });
      });
      
      if (shouldRedetect) {
        setTimeout(() => this.detectForms(), 500);
      }
    });

    observer.observe(document.body, {
      childList: true,
      subtree: true
    });
  }

  analyzeForms(sendResponse) {
    try {
      this.detectForms(); // Refresh form detection
      
      // Flatten all fields from all forms for the voice conversation
      const allFields = [];
      this.detectedForms.forEach(form => {
        form.fields.forEach(field => {
          allFields.push({
            index: field.index,
            type: field.fieldType, // Use fieldType for voice manager
            name: field.name,
            id: field.id,
            label: field.label,
            placeholder: field.placeholder,
            required: field.required,
            selector: field.selector,
            element: field.element
          });
        });
      });

      const formsData = this.detectedForms.map(form => ({
        index: form.index,
        type: form.type,
        action: form.action,
        method: form.method,
        fieldCount: form.fields.length,
        fields: form.fields.map(field => ({
          index: field.index,
          type: field.type,
          name: field.name,
          id: field.id,
          label: field.label,
          placeholder: field.placeholder,
          required: field.required,
          fieldType: field.fieldType,
          selector: field.selector
        }))
      }));

      sendResponse({
        success: true,
        forms: formsData,
        fields: allFields, // This is what the popup expects
        formsCount: this.detectedForms.length,
        url: window.location.href
      });
    } catch (error) {
      sendResponse({ success: false, error: error.message });
    }
  }

  async fillForm(formData, sendResponse) {
    try {
      const results = [];
      
      for (const form of this.detectedForms) {
        const formResult = {
          formIndex: form.index,
          filledFields: [],
          errors: []
        };

        for (const field of form.fields) {
          try {
            const value = this.mapDataToField(field, formData);
            
            if (value !== null && value !== undefined) {
              await this.fillField(field, value);
              formResult.filledFields.push({
                fieldName: field.name,
                fieldType: field.fieldType,
                value: value,
                success: true
              });
            }
          } catch (error) {
            formResult.errors.push({
              fieldName: field.name,
              error: error.message
            });
          }
        }

        results.push(formResult);
      }

      sendResponse({
        success: true,
        data: {
          results,
          message: 'Form filling completed'
        }
      });
    } catch (error) {
      sendResponse({ success: false, error: error.message });
    }
  }

  mapDataToField(field, userData) {
    // Map user data to appropriate field based on field type
    const mapping = {
      'name': userData.name,
      'firstName': userData.firstName || userData.name?.split(' ')[0],
      'lastName': userData.lastName || userData.name?.split(' ').slice(1).join(' '),
      'email': userData.email,
      'phone': userData.phone,
      'address': userData.address,
      'city': userData.city,
      'state': userData.state,
      'zipCode': userData.zipCode,
      'country': userData.country,
      'company': userData.company,
      'message': userData.message
    };

    return mapping[field.fieldType] || null;
  }

  async fillField(field, value) {
    const element = field.element;
    
    if (!element || !element.isConnected) {
      throw new Error('Field element not found or disconnected');
    }

    // Focus the field
    element.focus();

    // Clear existing value
    element.value = '';

    // Fill the field based on its type
    if (element.tagName === 'SELECT') {
      // Handle select dropdown
      const option = Array.from(element.options).find(opt => 
        opt.value.toLowerCase().includes(value.toLowerCase()) ||
        opt.text.toLowerCase().includes(value.toLowerCase())
      );
      
      if (option) {
        element.value = option.value;
      }
    } else {
      // Handle input and textarea
      element.value = value;
    }

    // Trigger events to notify the page of the change
    element.dispatchEvent(new Event('input', { bubbles: true }));
    element.dispatchEvent(new Event('change', { bubbles: true }));
    element.dispatchEvent(new Event('blur', { bubbles: true }));

    // Add visual feedback
    this.highlightField(element);
  }

  highlightField(element) {
    // Add temporary highlight to show field was filled
    const originalStyle = element.style.cssText;
    element.style.cssText += '; border: 2px solid #4CAF50 !important; background-color: #E8F5E8 !important;';
    
    setTimeout(() => {
      element.style.cssText = originalStyle;
    }, 2000);
  }

  highlightFields(data, sendResponse) {
    try {
      this.clearHighlights();
      
      this.detectedForms.forEach(form => {
        form.fields.forEach(field => {
          if (field.element && field.element.isConnected) {
            field.element.style.cssText += '; border: 2px solid #2196F3 !important;';
            this.highlightedFields.push(field.element);
          }
        });
      });

      sendResponse({ success: true });
    } catch (error) {
      sendResponse({ success: false, error: error.message });
    }
  }

  clearHighlights(sendResponse) {
    try {
      this.highlightedFields.forEach(element => {
        if (element && element.isConnected) {
          element.style.border = '';
          element.style.backgroundColor = '';
        }
      });
      
      this.highlightedFields = [];
      
      if (sendResponse) {
        sendResponse({ success: true });
      }
    } catch (error) {
      if (sendResponse) {
        sendResponse({ success: false, error: error.message });
      }
    }
  }
}

// Initialize the content script
const voiceFormFillerContent = new VoiceFormFillerContent();

// Export for testing
if (typeof module !== 'undefined' && module.exports) {
  module.exports = VoiceFormFillerContent;
}
