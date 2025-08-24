/**
 * Form Filler Utility
 * Handles intelligent form filling with extracted voice data
 */

class FormFiller {
    constructor() {
        this.fillHistory = [];
        this.fillStrategies = {
            'input': this.fillInputField.bind(this),
            'textarea': this.fillTextareaField.bind(this),
            'select': this.fillSelectField.bind(this),
            'checkbox': this.fillCheckboxField.bind(this),
            'radio': this.fillRadioField.bind(this)
        };
    }

    /**
     * Fill form fields with extracted data
     * @param {Array} fields - Detected form fields
     * @param {Object} extractedData - Data extracted from voice
     * @returns {Object} Fill results
     */
    async fillFields(fields, extractedData) {
        const results = {
            filled: [],
            failed: [],
            skipped: [],
            totalFields: fields.length
        };

        console.log('Starting form fill process:', { fields: fields.length, data: extractedData });

        for (const field of fields) {
            try {
                const fillResult = await this.fillSingleField(field, extractedData);
                
                if (fillResult.success) {
                    results.filled.push({
                        field: field.selector,
                        type: field.type,
                        value: fillResult.value,
                        confidence: fillResult.confidence
                    });
                } else if (fillResult.skipped) {
                    results.skipped.push({
                        field: field.selector,
                        reason: fillResult.reason
                    });
                } else {
                    results.failed.push({
                        field: field.selector,
                        error: fillResult.error
                    });
                }
            } catch (error) {
                console.error('Error filling field:', field.selector, error);
                results.failed.push({
                    field: field.selector,
                    error: error.message
                });
            }
        }

        // Store fill history
        this.fillHistory.push({
            timestamp: Date.now(),
            results: results,
            extractedData: extractedData
        });

        return results;
    }

    /**
     * Fill a single form field
     * @param {Object} field - Field information
     * @param {Object} extractedData - Extracted voice data
     * @returns {Object} Fill result
     */
    async fillSingleField(field, extractedData) {
        const element = document.querySelector(field.selector);
        
        if (!element) {
            return { success: false, error: 'Element not found' };
        }

        if (!this.isFieldVisible(element)) {
            return { success: false, skipped: true, reason: 'Field not visible' };
        }

        if (element.disabled || element.readOnly) {
            return { success: false, skipped: true, reason: 'Field is disabled or readonly' };
        }

        // Find matching data for this field
        const matchingData = this.findMatchingData(field, extractedData);
        
        if (!matchingData) {
            return { success: false, skipped: true, reason: 'No matching data found' };
        }

        // Use appropriate fill strategy
        const tagName = element.tagName.toLowerCase();
        const fillStrategy = this.fillStrategies[tagName] || this.fillInputField.bind(this);
        
        return await fillStrategy(element, field, matchingData);
    }

    /**
     * Find matching data for a field
     * @param {Object} field - Field information
     * @param {Object} extractedData - Extracted voice data
     * @returns {Object|null} Matching data with confidence score
     */
    findMatchingData(field, extractedData) {
        const matches = [];

        // Direct field type matching
        if (extractedData[field.type]) {
            matches.push({
                value: extractedData[field.type],
                confidence: 0.9,
                source: 'direct_type_match'
            });
        }

        // Label-based matching
        if (field.label) {
            const labelWords = field.label.toLowerCase().split(/\s+/);
            
            for (const [key, value] of Object.entries(extractedData)) {
                const keyWords = key.toLowerCase().split(/[_\s]+/);
                const commonWords = labelWords.filter(word => keyWords.includes(word));
                
                if (commonWords.length > 0) {
                    const confidence = commonWords.length / Math.max(labelWords.length, keyWords.length);
                    matches.push({
                        value: value,
                        confidence: confidence * 0.8,
                        source: 'label_match'
                    });
                }
            }
        }

        // Name attribute matching
        if (field.name) {
            const nameWords = field.name.toLowerCase().split(/[_\s]+/);
            
            for (const [key, value] of Object.entries(extractedData)) {
                const keyWords = key.toLowerCase().split(/[_\s]+/);
                const commonWords = nameWords.filter(word => keyWords.includes(word));
                
                if (commonWords.length > 0) {
                    const confidence = commonWords.length / Math.max(nameWords.length, keyWords.length);
                    matches.push({
                        value: value,
                        confidence: confidence * 0.7,
                        source: 'name_match'
                    });
                }
            }
        }

        // Placeholder matching
        if (field.placeholder) {
            const placeholderWords = field.placeholder.toLowerCase().split(/\s+/);
            
            for (const [key, value] of Object.entries(extractedData)) {
                const keyWords = key.toLowerCase().split(/[_\s]+/);
                const commonWords = placeholderWords.filter(word => keyWords.includes(word));
                
                if (commonWords.length > 0) {
                    const confidence = commonWords.length / Math.max(placeholderWords.length, keyWords.length);
                    matches.push({
                        value: value,
                        confidence: confidence * 0.6,
                        source: 'placeholder_match'
                    });
                }
            }
        }

        // Return best match
        if (matches.length === 0) return null;
        
        matches.sort((a, b) => b.confidence - a.confidence);
        return matches[0];
    }

    /**
     * Fill input field
     */
    async fillInputField(element, field, matchingData) {
        const inputType = element.type.toLowerCase();
        let value = matchingData.value;

        // Type-specific value processing
        switch (inputType) {
            case 'email':
                value = this.processEmailValue(value);
                break;
            case 'tel':
            case 'phone':
                value = this.processPhoneValue(value);
                break;
            case 'number':
                value = this.processNumberValue(value);
                break;
            case 'date':
                value = this.processDateValue(value);
                break;
            case 'url':
                value = this.processUrlValue(value);
                break;
        }

        if (value === null) {
            return { success: false, error: 'Invalid value for field type' };
        }

        // Clear existing value
        element.value = '';
        element.focus();

        // Simulate typing for better compatibility
        await this.simulateTyping(element, value);

        // Trigger events
        this.triggerEvents(element, ['input', 'change', 'blur']);

        return {
            success: true,
            value: value,
            confidence: matchingData.confidence
        };
    }

    /**
     * Fill textarea field
     */
    async fillTextareaField(element, field, matchingData) {
        const value = String(matchingData.value);
        
        element.value = '';
        element.focus();
        
        await this.simulateTyping(element, value);
        this.triggerEvents(element, ['input', 'change', 'blur']);

        return {
            success: true,
            value: value,
            confidence: matchingData.confidence
        };
    }

    /**
     * Fill select field
     */
    async fillSelectField(element, field, matchingData) {
        const value = String(matchingData.value).toLowerCase();
        const options = Array.from(element.options);
        
        // Try exact match first
        let selectedOption = options.find(option => 
            option.value.toLowerCase() === value || 
            option.text.toLowerCase() === value
        );

        // Try partial match
        if (!selectedOption) {
            selectedOption = options.find(option => 
                option.text.toLowerCase().includes(value) ||
                value.includes(option.text.toLowerCase())
            );
        }

        if (!selectedOption) {
            return { success: false, error: 'No matching option found' };
        }

        element.value = selectedOption.value;
        element.selectedIndex = selectedOption.index;
        
        this.triggerEvents(element, ['change', 'blur']);

        return {
            success: true,
            value: selectedOption.text,
            confidence: matchingData.confidence
        };
    }

    /**
     * Fill checkbox field
     */
    async fillCheckboxField(element, field, matchingData) {
        const value = String(matchingData.value).toLowerCase();
        const shouldCheck = ['yes', 'true', '1', 'on', 'checked', 'agree', 'accept'].includes(value);
        
        element.checked = shouldCheck;
        this.triggerEvents(element, ['change', 'click']);

        return {
            success: true,
            value: shouldCheck,
            confidence: matchingData.confidence
        };
    }

    /**
     * Fill radio field
     */
    async fillRadioField(element, field, matchingData) {
        const value = String(matchingData.value).toLowerCase();
        const radioGroup = document.querySelectorAll(`input[name="${element.name}"]`);
        
        // Find matching radio button
        let targetRadio = null;
        
        for (const radio of radioGroup) {
            const radioValue = radio.value.toLowerCase();
            const radioLabel = this.getRadioLabel(radio);
            
            if (radioValue === value || 
                (radioLabel && radioLabel.toLowerCase().includes(value))) {
                targetRadio = radio;
                break;
            }
        }

        if (!targetRadio) {
            return { success: false, error: 'No matching radio option found' };
        }

        targetRadio.checked = true;
        this.triggerEvents(targetRadio, ['change', 'click']);

        return {
            success: true,
            value: targetRadio.value,
            confidence: matchingData.confidence
        };
    }

    /**
     * Get label for radio button
     */
    getRadioLabel(radioElement) {
        // Check for associated label
        if (radioElement.id) {
            const label = document.querySelector(`label[for="${radioElement.id}"]`);
            if (label) return label.textContent.trim();
        }

        // Check parent label
        const parentLabel = radioElement.closest('label');
        if (parentLabel) {
            return parentLabel.textContent.replace(radioElement.value, '').trim();
        }

        // Check next sibling text
        const nextSibling = radioElement.nextSibling;
        if (nextSibling && nextSibling.nodeType === Node.TEXT_NODE) {
            return nextSibling.textContent.trim();
        }

        return null;
    }

    /**
     * Process email value
     */
    processEmailValue(value) {
        const emailRegex = /\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Z|a-z]{2,}\b/;
        const match = String(value).match(emailRegex);
        return match ? match[0] : null;
    }

    /**
     * Process phone value
     */
    processPhoneValue(value) {
        // Extract digits and common phone formats
        const phoneRegex = /[\d\s\-\(\)\+\.]{10,}/;
        const match = String(value).match(phoneRegex);
        return match ? match[0].trim() : null;
    }

    /**
     * Process number value
     */
    processNumberValue(value) {
        const numberRegex = /\d+(\.\d+)?/;
        const match = String(value).match(numberRegex);
        return match ? match[0] : null;
    }

    /**
     * Process date value
     */
    processDateValue(value) {
        try {
            const date = new Date(value);
            if (isNaN(date.getTime())) return null;
            return date.toISOString().split('T')[0]; // YYYY-MM-DD format
        } catch {
            return null;
        }
    }

    /**
     * Process URL value
     */
    processUrlValue(value) {
        try {
            const url = new URL(value);
            return url.toString();
        } catch {
            // Try adding protocol
            try {
                const url = new URL('https://' + value);
                return url.toString();
            } catch {
                return null;
            }
        }
    }

    /**
     * Simulate typing for better compatibility
     */
    async simulateTyping(element, text) {
        for (let i = 0; i < text.length; i++) {
            element.value += text[i];
            
            // Trigger input event for each character
            element.dispatchEvent(new Event('input', { bubbles: true }));
            
            // Small delay to simulate human typing
            await new Promise(resolve => setTimeout(resolve, 10));
        }
    }

    /**
     * Trigger events on element
     */
    triggerEvents(element, eventTypes) {
        eventTypes.forEach(eventType => {
            const event = new Event(eventType, { bubbles: true });
            element.dispatchEvent(event);
        });
    }

    /**
     * Check if field is visible
     */
    isFieldVisible(element) {
        const rect = element.getBoundingClientRect();
        const style = window.getComputedStyle(element);
        
        return rect.width > 0 && 
               rect.height > 0 && 
               style.visibility !== 'hidden' && 
               style.display !== 'none' &&
               style.opacity !== '0';
    }

    /**
     * Get fill history
     */
    getFillHistory() {
        return this.fillHistory;
    }

    /**
     * Clear fill history
     */
    clearFillHistory() {
        this.fillHistory = [];
    }

    /**
     * Undo last fill operation
     */
    async undoLastFill() {
        if (this.fillHistory.length === 0) {
            return { success: false, error: 'No fill history available' };
        }

        const lastFill = this.fillHistory[this.fillHistory.length - 1];
        const undoResults = {
            cleared: [],
            failed: []
        };

        for (const filledField of lastFill.results.filled) {
            try {
                const element = document.querySelector(filledField.field);
                if (element) {
                    if (element.type === 'checkbox' || element.type === 'radio') {
                        element.checked = false;
                    } else {
                        element.value = '';
                    }
                    this.triggerEvents(element, ['input', 'change']);
                    undoResults.cleared.push(filledField.field);
                } else {
                    undoResults.failed.push({
                        field: filledField.field,
                        error: 'Element not found'
                    });
                }
            } catch (error) {
                undoResults.failed.push({
                    field: filledField.field,
                    error: error.message
                });
            }
        }

        return { success: true, results: undoResults };
    }
}

// Export for use in other modules
if (typeof module !== 'undefined' && module.exports) {
    module.exports = FormFiller;
} else {
    window.FormFiller = FormFiller;
}
