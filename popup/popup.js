/**
 * Voice Form Filler Extension - Popup JavaScript
 * Handles voice conversations, form detection, and intelligent form filling
 */

class VoiceFormFillerPopup {
    constructor() {
        this.voiceManager = null;
        this.detectedForms = [];
        this.detectedFields = [];
        this.currentLanguage = 'en-US';
        this.conversationActive = false;
        this.formData = {};
        
        this.init();
    }

    async init() {
        console.log('Voice Form Filler popup initialized');
        
        // Initialize DOM elements
        this.initializeElements();
        
        // Initialize voice manager
        this.voiceManager = new VoiceManager();
        
        // Set up voice manager UI callbacks
        this.voiceManager.setUICallbacks({
            onShowDoneButton: (onDone) => this.showDoneSpeakingButton(onDone),
            onHideDoneButton: () => this.hideDoneSpeakingButton(),
            onUpdateTranscript: (transcript) => this.updateTranscriptDisplay(transcript)
        });
        
        // Set up event listeners
        this.setupEventListeners();
        
        // Load initial data
        await this.loadSettings();
        await this.detectForms();
        
        // Update UI state
        this.updateUI();
    }

    initializeElements() {
        // Status elements
        this.statusIndicator = document.getElementById('statusIndicator');
        this.statusText = document.getElementById('statusText');
        
        // Form detection elements
        this.detectionLoading = document.getElementById('detectionLoading');
        this.formCount = document.getElementById('formCount');
        this.countBadge = document.getElementById('countBadge');
        this.countText = document.getElementById('countText');
        this.refreshBtn = document.getElementById('refreshBtn');
        
        // Voice control elements
        this.languageSelect = document.getElementById('languageSelect');
        this.recordBtn = document.getElementById('recordBtn');
        this.stopBtn = document.getElementById('stopBtn');
        this.recordingIndicator = document.getElementById('recordingIndicator');
        this.transcriptArea = document.getElementById('transcriptArea');
        this.transcript = document.getElementById('transcript');
        
        // Conversation elements
        this.conversationContent = document.getElementById('conversationContent');
        this.conversationStatus = document.getElementById('conversationStatus');
        this.progressBar = document.getElementById('progressBar');
        this.progressFill = document.getElementById('progressFill');
        this.progressText = document.getElementById('progressText');
        this.currentQuestion = document.getElementById('currentQuestion');
        this.questionText = document.getElementById('questionText');
        this.skipBtn = document.getElementById('skipBtn');
        this.repeatBtn = document.getElementById('repeatBtn');
        this.pauseBtn = document.getElementById('pauseBtn');
        this.stopConversationBtn = document.getElementById('stopConversationBtn');
        this.conversationLog = document.getElementById('conversationLog');
        this.logContent = document.getElementById('logContent');
        
        // Manual input elements
        this.manualToggle = document.getElementById('manualToggle');
        this.manualInputs = document.getElementById('manualInputs');
        this.nameInput = document.getElementById('nameInput');
        this.emailInput = document.getElementById('emailInput');
        this.phoneInput = document.getElementById('phoneInput');
        this.addressInput = document.getElementById('addressInput');
        this.cityInput = document.getElementById('cityInput');
        this.stateInput = document.getElementById('stateInput');
        this.zipInput = document.getElementById('zipInput');
        this.countryInput = document.getElementById('countryInput');
        
        // Action buttons
        this.fillBtn = document.getElementById('fillBtn');
        this.highlightBtn = document.getElementById('highlightBtn');
        
        // Results elements
        this.resultsSection = document.getElementById('resultsSection');
        this.resultsContent = document.getElementById('resultsContent');
        this.clearResultsBtn = document.getElementById('clearResultsBtn');
        
        // Footer buttons
        this.settingsBtn = document.getElementById('settingsBtn');
        this.helpBtn = document.getElementById('helpBtn');
        
        // Toast container
        this.toastContainer = document.getElementById('toastContainer');
    }

    setupEventListeners() {
        // Form detection
        this.refreshBtn.addEventListener('click', () => this.detectForms());
        
        // Language selection
        this.languageSelect.addEventListener('change', (e) => {
            this.currentLanguage = e.target.value;
            this.voiceManager.setLanguage(this.currentLanguage);
            this.saveSettings();
        });
        
        // Voice controls - now starts conversation instead of simple recording
        this.recordBtn.addEventListener('click', () => this.startVoiceConversation());
        this.stopBtn.addEventListener('click', () => this.stopRecording());
        
        // Conversation controls
        this.skipBtn.addEventListener('click', () => this.skipCurrentQuestion());
        this.repeatBtn.addEventListener('click', () => this.repeatCurrentQuestion());
        this.pauseBtn.addEventListener('click', () => this.pauseConversation());
        this.stopConversationBtn.addEventListener('click', () => this.stopConversation());
        
        // Manual input toggle
        this.manualToggle.addEventListener('click', () => this.toggleManualInputs());
        
        // Manual input changes
        const inputs = [this.nameInput, this.emailInput, this.phoneInput, 
                       this.addressInput, this.cityInput, this.stateInput, 
                       this.zipInput, this.countryInput];
        
        inputs.forEach(input => {
            input.addEventListener('input', () => this.updateFormData());
        });
        
        // Action buttons
        this.fillBtn.addEventListener('click', () => this.fillForms());
        this.highlightBtn.addEventListener('click', () => this.highlightFields());
        
        // Results
        this.clearResultsBtn.addEventListener('click', () => this.clearResults());
        
        // Footer buttons
        this.settingsBtn.addEventListener('click', () => this.openSettings());
        this.helpBtn.addEventListener('click', () => this.openHelp());
    }

    async loadSettings() {
        try {
            const result = await chrome.storage.sync.get(['language']);
            this.currentLanguage = result.language || 'en-US';
            this.languageSelect.value = this.currentLanguage;
            this.voiceManager.setLanguage(this.currentLanguage);
        } catch (error) {
            console.error('Error loading settings:', error);
        }
    }

    async saveSettings() {
        try {
            await chrome.storage.sync.set({
                language: this.currentLanguage
            });
        } catch (error) {
            console.error('Error saving settings:', error);
        }
    }

    async detectForms() {
        try {
            console.log('Popup: detectForms called');
            this.setStatus('Detecting forms...', 'info');
            this.showLoading(true);
            
            console.log('Popup: Sending ANALYZE_FORMS message to background');
            const response = await chrome.runtime.sendMessage({
                type: 'ANALYZE_FORMS'
            });
            
            console.log('Popup: Received response from background:', response);
            
            if (response && response.success) {
                console.log('Popup: Processing successful response');
                this.detectedForms = response.data.forms || [];
                this.detectedFields = response.data.fields || [];
                this.updateFormCount(this.detectedFields.length);
                this.setStatus('Ready', 'success');
                
                // Enable buttons if forms are detected
                if (this.detectedFields.length > 0) {
                    this.recordBtn.disabled = false;
                    this.fillBtn.disabled = false;
                    this.highlightBtn.disabled = false;
                    
                    // Update button text to reflect conversation mode
                    this.recordBtn.querySelector('.btn-text').textContent = 'Start Voice Conversation';
                }
                
                this.showToast(`Found ${this.detectedFields.length} form field(s)`, 'success');
            } else {
                console.log('Popup: Response indicates no forms found');
                this.setStatus('No forms detected', 'warning');
                this.updateFormCount(0);
                this.showToast('No forms found on this page', 'warning');
            }
        } catch (error) {
            console.error('Popup: Error detecting forms:', error);
            this.setStatus('Error', 'error');
            this.showToast('Failed to detect forms: ' + error.message, 'error');
        } finally {
            this.showLoading(false);
        }
    }

    async startVoiceConversation() {
        if (this.detectedFields.length === 0) {
            this.showToast('No form fields detected. Please refresh and try again.', 'warning');
            return;
        }

        if (!this.voiceManager.isSpeechRecognitionSupported()) {
            this.showToast('Speech recognition is not supported in this browser', 'error');
            return;
        }

        if (!this.voiceManager.isSpeechSynthesisSupported()) {
            this.showToast('Speech synthesis is not supported in this browser', 'error');
            return;
        }

        try {
            this.conversationActive = true;
            this.updateConversationUI(true);
            
            // Set up conversation callbacks
            const callbacks = {
                onProgress: (progress) => this.updateProgress(progress),
                onQuestionComplete: (data) => this.onQuestionComplete(data),
                onConversationComplete: (data) => this.onConversationComplete(data),
                onError: (error) => this.onConversationError(error)
            };
            
            // Start the conversation
            await this.voiceManager.startConversation(this.detectedFields, callbacks);
            
        } catch (error) {
            console.error('Error starting voice conversation:', error);
            this.showToast('Failed to start voice conversation: ' + error.message, 'error');
            this.conversationActive = false;
            this.updateConversationUI(false);
        }
    }

    updateConversationUI(active) {
        if (active) {
            // Hide regular voice controls
            this.recordBtn.style.display = 'none';
            this.recordingIndicator.classList.add('hidden');
            
            // Show conversation controls
            this.pauseBtn.style.display = 'block';
            this.stopConversationBtn.style.display = 'block';
            this.progressBar.classList.remove('hidden');
            this.currentQuestion.classList.remove('hidden');
            
            // Update status
            this.setStatus('Voice conversation active', 'info');
            
        } else {
            // Show regular voice controls
            this.recordBtn.style.display = 'flex';
            
            // Hide conversation controls
            this.pauseBtn.style.display = 'none';
            this.stopConversationBtn.style.display = 'none';
            this.progressBar.classList.add('hidden');
            this.currentQuestion.classList.add('hidden');
            
            // Update status
            this.setStatus('Ready', 'success');
        }
    }

    updateProgress(progress) {
        // Update progress bar
        const percentage = (progress.current / progress.total) * 100;
        this.progressFill.style.width = `${percentage}%`;
        this.progressText.textContent = `${progress.current} / ${progress.total}`;
        
        // Update current question
        this.questionText.textContent = progress.question;
        
        // Update status
        this.setStatus(`Question ${progress.current} of ${progress.total}`, 'info');
    }

    onQuestionComplete(data) {
        // Add to conversation log
        this.addToConversationLog(data.question.text, data.response);
        
        // Update manual inputs if applicable
        this.updateManualInputFromResponse(data);
        
        console.log('Question completed:', data);
    }

    onConversationComplete(data) {
        this.conversationActive = false;
        this.updateConversationUI(false);
        
        // Show conversation log
        this.conversationLog.classList.remove('hidden');
        
        // Extract form data from responses
        this.extractFormDataFromConversation(data.responses);
        
        // Auto-fill forms
        this.fillForms();
        
        this.showToast(`Conversation completed! Collected ${data.completedQuestions} responses.`, 'success');
        this.setStatus('Conversation completed', 'success');
    }

    onConversationError(error) {
        this.conversationActive = false;
        this.updateConversationUI(false);
        this.showToast('Conversation error: ' + error, 'error');
        this.setStatus('Error', 'error');
    }

    addToConversationLog(question, response) {
        const logItem = document.createElement('div');
        logItem.className = 'log-item';
        
        const logQuestion = document.createElement('div');
        logQuestion.className = 'log-question';
        logQuestion.textContent = question;
        
        const logResponse = document.createElement('div');
        logResponse.className = 'log-response';
        logResponse.textContent = response;
        
        logItem.appendChild(logQuestion);
        logItem.appendChild(logResponse);
        this.logContent.appendChild(logItem);
        
        // Scroll to bottom
        this.logContent.scrollTop = this.logContent.scrollHeight;
    }

    updateManualInputFromResponse(data) {
        const fieldType = data.question.type;
        const processedData = data.processedData;
        
        switch (fieldType) {
            case 'name':
            case 'firstName':
            case 'lastName':
                if (this.nameInput.value === '') {
                    this.nameInput.value = processedData;
                }
                break;
            case 'email':
                if (this.emailInput.value === '') {
                    this.emailInput.value = processedData;
                }
                break;
            case 'phone':
                if (this.phoneInput.value === '') {
                    this.phoneInput.value = processedData;
                }
                break;
            case 'address':
                if (this.addressInput.value === '') {
                    this.addressInput.value = processedData;
                }
                break;
            case 'city':
                if (this.cityInput.value === '') {
                    this.cityInput.value = processedData;
                }
                break;
            case 'state':
                if (this.stateInput.value === '') {
                    this.stateInput.value = processedData;
                }
                break;
            case 'zipCode':
                if (this.zipInput.value === '') {
                    this.zipInput.value = processedData;
                }
                break;
            case 'country':
                if (this.countryInput.value === '') {
                    this.countryInput.value = processedData;
                }
                break;
        }
        
        this.updateFormData();
    }

    extractFormDataFromConversation(responses) {
        this.formData = {};
        
        for (const [fieldId, responseData] of Object.entries(responses)) {
            const fieldType = responseData.field.type;
            const processedData = responseData.processedData;
            
            this.formData[fieldType] = processedData;
        }
        
        console.log('Extracted form data:', this.formData);
    }

    skipCurrentQuestion() {
        if (this.voiceManager && this.conversationActive) {
            this.voiceManager.skipCurrentQuestion();
        }
    }

    repeatCurrentQuestion() {
        if (this.voiceManager && this.conversationActive) {
            this.voiceManager.repeatCurrentQuestion();
        }
    }

    pauseConversation() {
        // For now, just stop the conversation
        this.stopConversation();
    }

    stopConversation() {
        if (this.voiceManager && this.conversationActive) {
            this.voiceManager.stopConversation();
            this.conversationActive = false;
            this.updateConversationUI(false);
            this.showToast('Conversation stopped', 'info');
        }
    }

    // Legacy recording methods (kept for compatibility)
    async startRecording() {
        // This is now handled by startVoiceConversation
        this.startVoiceConversation();
    }

    stopRecording() {
        if (this.conversationActive) {
            this.stopConversation();
        }
    }

    updateFormData() {
        this.formData = {
            name: this.nameInput.value,
            email: this.emailInput.value,
            phone: this.phoneInput.value,
            address: this.addressInput.value,
            city: this.cityInput.value,
            state: this.stateInput.value,
            zipCode: this.zipInput.value,
            country: this.countryInput.value
        };
    }

    toggleManualInputs() {
        const isHidden = this.manualInputs.classList.contains('hidden');
        
        if (isHidden) {
            this.manualInputs.classList.remove('hidden');
            this.manualToggle.classList.add('active');
        } else {
            this.manualInputs.classList.add('hidden');
            this.manualToggle.classList.remove('active');
        }
    }

    async fillForms() {
        try {
            this.setStatus('Filling forms...', 'info');
            this.fillBtn.disabled = true;
            
            // Get current form data
            this.updateFormData();
            
            // Check if we have any data to fill
            const hasData = Object.values(this.formData).some(value => value && value.trim());
            
            if (!hasData) {
                this.showToast('Please provide some information to fill', 'warning');
                return;
            }
            
            const response = await chrome.runtime.sendMessage({
                type: 'FILL_FORM',
                data: this.formData
            });
            
            if (response.success) {
                this.displayResults(response.data);
                this.setStatus('Forms filled successfully', 'success');
                this.showToast('Forms filled successfully!', 'success');
            } else {
                this.showToast('Failed to fill forms', 'error');
            }
        } catch (error) {
            console.error('Error filling forms:', error);
            this.showToast('Error filling forms', 'error');
        } finally {
            this.fillBtn.disabled = false;
            this.setStatus('Ready', 'success');
        }
    }

    async highlightFields() {
        try {
            const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
            
            await chrome.tabs.sendMessage(tab.id, {
                type: 'HIGHLIGHT_FIELDS'
            });
            
            this.showToast('Form fields highlighted', 'info');
        } catch (error) {
            console.error('Error highlighting fields:', error);
            this.showToast('Failed to highlight fields', 'error');
        }
    }

    displayResults(results) {
        this.resultsContent.innerHTML = '';
        
        if (results.filled && results.filled.length > 0) {
            results.filled.forEach((item, index) => {
                const resultItem = document.createElement('div');
                resultItem.className = 'result-item success';
                
                const title = document.createElement('div');
                title.className = 'result-title';
                title.textContent = `Field: ${item.type}`;
                
                const details = document.createElement('div');
                details.className = 'result-details';
                details.textContent = `Value: ${item.value} (Confidence: ${Math.round(item.confidence * 100)}%)`;
                
                resultItem.appendChild(title);
                resultItem.appendChild(details);
                this.resultsContent.appendChild(resultItem);
            });
            
            this.resultsSection.classList.remove('hidden');
        }
        
        if (results.failed && results.failed.length > 0) {
            results.failed.forEach((item) => {
                const resultItem = document.createElement('div');
                resultItem.className = 'result-item error';
                
                const title = document.createElement('div');
                title.className = 'result-title';
                title.textContent = `Failed: ${item.field}`;
                
                const details = document.createElement('div');
                details.className = 'result-details';
                details.textContent = `Error: ${item.error}`;
                
                resultItem.appendChild(title);
                resultItem.appendChild(details);
                this.resultsContent.appendChild(resultItem);
            });
        }
    }

    clearResults() {
        this.resultsContent.innerHTML = '';
        this.resultsSection.classList.add('hidden');
        this.conversationLog.classList.add('hidden');
        this.logContent.innerHTML = '';
    }

    updateFormCount(count) {
        this.countBadge.textContent = count;
        this.countText.textContent = count === 1 ? 'field detected' : 'fields detected';
        
        if (count > 0) {
            this.formCount.classList.remove('hidden');
        } else {
            this.formCount.classList.add('hidden');
        }
    }

    showLoading(show) {
        if (show) {
            this.detectionLoading.classList.remove('hidden');
            this.formCount.classList.add('hidden');
        } else {
            this.detectionLoading.classList.add('hidden');
        }
    }

    setStatus(text, type = 'info') {
        this.statusText.textContent = text;
        
        const statusDot = this.statusIndicator.querySelector('.status-dot');
        statusDot.className = 'status-dot';
        
        if (type === 'error') {
            statusDot.classList.add('error');
        } else if (type === 'warning') {
            statusDot.classList.add('warning');
        }
    }

    updateUI() {
        // Update language select
        this.languageSelect.value = this.currentLanguage;
        
        // Update form data from inputs
        this.updateFormData();
        
        // Check browser support
        if (!this.voiceManager.isSpeechRecognitionSupported()) {
            this.showToast('Speech recognition not supported in this browser', 'warning');
            this.recordBtn.disabled = true;
        }
        
        if (!this.voiceManager.isSpeechSynthesisSupported()) {
            this.showToast('Speech synthesis not supported in this browser', 'warning');
        }
    }

    showToast(message, type = 'info') {
        const toast = document.createElement('div');
        toast.className = `toast ${type}`;
        toast.textContent = message;
        
        this.toastContainer.appendChild(toast);
        
        // Auto remove after 4 seconds
        setTimeout(() => {
            if (toast.parentNode) {
                toast.parentNode.removeChild(toast);
            }
        }, 4000);
    }

    openSettings() {
        chrome.runtime.openOptionsPage();
    }

    openHelp() {
        chrome.tabs.create({
            url: 'https://github.com/voice-form-filler/extension#readme'
        });
    }

    // Voice Manager UI Callback Methods
    showDoneSpeakingButton(onDone) {
        console.log('showDoneSpeakingButton called with onDone:', typeof onDone);
        
        // Get the dedicated button container and button
        const container = document.getElementById('doneSpeakingContainer');
        const btn = document.getElementById('doneSpeakingBtn');
        
        if (container && btn) {
            // Show the container
            container.classList.remove('hidden');
            
            // Set click handler
            btn.onclick = onDone;
            
            console.log('Done Speaking button is now visible');
            
            // Show transcript area
            this.transcriptArea.classList.remove('hidden');
            this.transcript.textContent = 'Listening... Speak now and click "Done Speaking" when finished.';
        } else {
            console.error('Could not find Done Speaking button elements');
        }
    }

    hideDoneSpeakingButton() {
        console.log('hideDoneSpeakingButton called');
        
        // Get the dedicated button container
        const container = document.getElementById('doneSpeakingContainer');
        
        if (container) {
            container.classList.add('hidden');
            console.log('Done Speaking button is now hidden');
        }
        
        // Hide transcript area
        this.transcriptArea.classList.add('hidden');
    }

    updateTranscriptDisplay(transcript) {
        if (this.transcript) {
            this.transcript.textContent = transcript || 'Listening...';
        }
    }
}

// Initialize popup when DOM is loaded
document.addEventListener('DOMContentLoaded', () => {
    window.voiceFormFillerPopup = new VoiceFormFillerPopup();
});

// Handle popup close
window.addEventListener('beforeunload', () => {
    if (window.voiceFormFillerPopup && window.voiceFormFillerPopup.conversationActive) {
        window.voiceFormFillerPopup.stopConversation();
    }
});
