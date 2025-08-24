// Background service worker for Voice Form Filler Extension
// Handles API calls, storage, and communication between components

class VoiceFormFillerBackground {
  constructor() {
    this.isActive = false;
    this.currentTabId = null;
    this.formData = {};
    
    this.setupEventListeners();
  }

  setupEventListeners() {
    // Extension installation
    chrome.runtime.onInstalled.addListener((details) => {
      console.log('Voice Form Filler installed:', details.reason);
      this.initializeExtension();
    });

    // Tab updates
    chrome.tabs.onUpdated.addListener((tabId, changeInfo, tab) => {
      if (changeInfo.status === 'complete' && tab.url) {
        this.handleTabUpdate(tabId, tab);
      }
    });

    // Messages from content script and popup
    chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
      this.handleMessage(message, sender, sendResponse);
      return true; // Keep message channel open for async responses
    });

    // Extension icon click
    chrome.action.onClicked.addListener((tab) => {
      this.handleIconClick(tab);
    });
  }

  async initializeExtension() {
    try {
      // Set default settings
      const defaultSettings = {
        isEnabled: true,
        language: 'en-US',
        voiceSpeed: 1.0,
        voicePitch: 0,
        autoDetectForms: true,
        confirmBeforeFilling: true
      };

      // Check if settings already exist
      const existingSettings = await chrome.storage.sync.get('settings');
      if (!existingSettings.settings) {
        await chrome.storage.sync.set({ settings: defaultSettings });
        console.log('Default settings initialized');
      }

      // Initialize form data storage
      await chrome.storage.local.set({ formData: {} });
      
    } catch (error) {
      console.error('Error initializing extension:', error);
    }
  }

  async handleTabUpdate(tabId, tab) {
    try {
      // Skip non-http(s) URLs
      if (!tab.url.startsWith('http')) return;

      // Inject content script if needed
      await this.ensureContentScriptInjected(tabId);
      
      // Update current tab
      this.currentTabId = tabId;
      
    } catch (error) {
      console.error('Error handling tab update:', error);
    }
  }

  async ensureContentScriptInjected(tabId) {
    try {
      // Check if content script is already injected
      const results = await chrome.scripting.executeScript({
        target: { tabId },
        func: () => window.voiceFormFillerInjected || false
      });

      if (!results[0].result) {
        // Inject content script
        await chrome.scripting.executeScript({
          target: { tabId },
          files: ['content.js']
        });
      }
    } catch (error) {
      console.error('Error injecting content script:', error);
    }
  }

  async handleMessage(message, sender, sendResponse) {
    try {
      switch (message.type) {
        case 'ANALYZE_FORMS':
          await this.analyzeForms(message.data, sendResponse);
          break;

        case 'PROCESS_VOICE':
          await this.processVoiceInput(message.data, sendResponse);
          break;

        case 'FILL_FORM':
          await this.fillForm(message.data, sendResponse);
          break;

        case 'GET_SETTINGS':
          await this.getSettings(sendResponse);
          break;

        case 'UPDATE_SETTINGS':
          await this.updateSettings(message.data, sendResponse);
          break;

        case 'STORE_FORM_DATA':
          await this.storeFormData(message.data, sendResponse);
          break;

        case 'GET_FORM_DATA':
          await this.getFormData(message.data, sendResponse);
          break;

        default:
          console.warn('Unknown message type:', message.type);
          sendResponse({ success: false, error: 'Unknown message type' });
      }
    } catch (error) {
      console.error('Error handling message:', error);
      sendResponse({ success: false, error: error.message });
    }
  }

  async analyzeForms(data, sendResponse) {
    try {
      console.log('Background: analyzeForms called');
      
      // Get the current active tab
      const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
      
      if (!tab) {
        console.error('Background: No active tab found');
        sendResponse({ success: false, error: 'No active tab found' });
        return;
      }

      console.log('Background: Active tab found:', tab.url);

      // Skip non-http(s) URLs
      if (!tab.url.startsWith('http') && !tab.url.startsWith('file:')) {
        console.error('Background: Invalid URL type:', tab.url);
        sendResponse({ success: false, error: 'Cannot analyze forms on this type of page' });
        return;
      }

      // Update current tab ID
      this.currentTabId = tab.id;
      
      // Ensure content script is injected
      console.log('Background: Ensuring content script is injected');
      await this.ensureContentScriptInjected(tab.id);
      
      // Send message to content script to analyze forms
      console.log('Background: Sending ANALYZE_FORMS_REQUEST to content script');
      const response = await chrome.tabs.sendMessage(tab.id, {
        type: 'ANALYZE_FORMS_REQUEST'
      });

      console.log('Background: Received response from content script:', response);

      if (response && response.success) {
        console.log('Background: Sending success response to popup');
        sendResponse({ 
          success: true, 
          data: {
            forms: response.forms || [],
            fields: response.fields || []
          }
        });
      } else {
        console.error('Background: Content script returned failure or no response');
        sendResponse({ success: false, error: 'No forms found on this page' });
      }
    } catch (error) {
      console.error('Background: Error analyzing forms:', error);
      sendResponse({ success: false, error: error.message });
    }
  }

  async processVoiceInput(data, sendResponse) {
    try {
      // This would integrate with speech-to-text service
      // For now, we'll simulate the processing
      const { audioData, language } = data;
      
      // Simulate API call to speech service
      const transcript = await this.speechToText(audioData, language);
      
      // Process the transcript to extract form data
      const extractedData = await this.extractFormData(transcript);
      
      sendResponse({ 
        success: true, 
        data: { 
          transcript, 
          extractedData 
        } 
      });
    } catch (error) {
      sendResponse({ success: false, error: error.message });
    }
  }

  async speechToText(audioData, language) {
    // Simulate speech-to-text processing
    // In production, this would call Google Cloud Speech API or similar
    return new Promise((resolve) => {
      setTimeout(() => {
        resolve("My name is John Doe and my email is john@example.com");
      }, 1000);
    });
  }

  async extractFormData(transcript) {
    // Simple extraction logic - in production, use more sophisticated NLP
    const data = {};
    
    // Extract name
    const nameMatch = transcript.match(/(?:my name is|i am|call me)\s+([a-zA-Z\s]+)/i);
    if (nameMatch) {
      data.name = nameMatch[1].trim();
    }

    // Extract email
    const emailMatch = transcript.match(/([a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,})/);
    if (emailMatch) {
      data.email = emailMatch[1];
    }

    // Extract phone
    const phoneMatch = transcript.match(/(\d{3}[-.\s]?\d{3}[-.\s]?\d{4}|\d{10})/);
    if (phoneMatch) {
      data.phone = phoneMatch[1];
    }

    return data;
  }

  async fillForm(data, sendResponse) {
    try {
      // Get the current active tab
      const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
      
      if (!tab) {
        sendResponse({ success: false, error: 'No active tab found' });
        return;
      }

      // Send form data to content script for filling
      const response = await chrome.tabs.sendMessage(tab.id, {
        type: 'FILL_FORM_REQUEST',
        data: data
      });

      sendResponse({ success: true, data: response });
    } catch (error) {
      sendResponse({ success: false, error: error.message });
    }
  }

  async getSettings(sendResponse) {
    try {
      const result = await chrome.storage.sync.get('settings');
      sendResponse({ success: true, data: result.settings });
    } catch (error) {
      sendResponse({ success: false, error: error.message });
    }
  }

  async updateSettings(settings, sendResponse) {
    try {
      await chrome.storage.sync.set({ settings });
      sendResponse({ success: true });
    } catch (error) {
      sendResponse({ success: false, error: error.message });
    }
  }

  async storeFormData(data, sendResponse) {
    try {
      const { url, formData } = data;
      const stored = await chrome.storage.local.get('formData');
      const allFormData = stored.formData || {};
      
      allFormData[url] = {
        ...formData,
        timestamp: Date.now()
      };

      await chrome.storage.local.set({ formData: allFormData });
      sendResponse({ success: true });
    } catch (error) {
      sendResponse({ success: false, error: error.message });
    }
  }

  async getFormData(data, sendResponse) {
    try {
      const { url } = data;
      const stored = await chrome.storage.local.get('formData');
      const formData = stored.formData?.[url] || null;
      
      sendResponse({ success: true, data: formData });
    } catch (error) {
      sendResponse({ success: false, error: error.message });
    }
  }

  handleIconClick(tab) {
    // Icon click is handled by popup, but we can track usage here
    console.log('Extension icon clicked on tab:', tab.url);
  }
}

// Initialize the background service
const voiceFormFillerBackground = new VoiceFormFillerBackground();

// Export for testing
if (typeof module !== 'undefined' && module.exports) {
  module.exports = VoiceFormFillerBackground;
}
