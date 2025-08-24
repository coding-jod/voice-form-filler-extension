/**
 * Voice Manager - Browser Native Web Speech API
 * Handles TTS and STT using only browser native APIs (completely free)
 */

class VoiceManager {
    constructor() {
        this.isRecording = false;
        this.mediaRecorder = null;
        this.audioChunks = [];
        this.recognition = null;
        this.synthesis = null;
        this.currentLanguage = 'en-US';
        
        // Voice conversation state
        this.conversationActive = false;
        this.currentQuestionIndex = 0;
        this.questions = [];
        this.responses = {};
        this.onQuestionComplete = null;
        this.onConversationComplete = null;
        
        this.supportedLanguages = [
            { code: 'en-US', name: 'English (US)', flag: '🇺🇸' },
            { code: 'en-GB', name: 'English (UK)', flag: '🇬🇧' },
            { code: 'es-ES', name: 'Spanish', flag: '🇪🇸' },
            { code: 'fr-FR', name: 'French', flag: '🇫🇷' },
            { code: 'de-DE', name: 'German', flag: '🇩🇪' },
            { code: 'it-IT', name: 'Italian', flag: '🇮🇹' },
            { code: 'pt-PT', name: 'Portuguese', flag: '🇵🇹' },
            { code: 'ru-RU', name: 'Russian', flag: '🇷🇺' },
            { code: 'ja-JP', name: 'Japanese', flag: '🇯🇵' },
            { code: 'ko-KR', name: 'Korean', flag: '🇰🇷' },
            { code: 'zh-CN', name: 'Chinese', flag: '🇨🇳' },
            { code: 'hi-IN', name: 'Hindi', flag: '🇮🇳' },
            { code: 'ar-SA', name: 'Arabic', flag: '🇸🇦' }
        ];
        
        this.initializeAPIs();
    }

    /**
     * Initialize Web Speech APIs
     */
    initializeAPIs() {
        // Initialize Speech Recognition
        if ('webkitSpeechRecognition' in window) {
            this.recognition = new webkitSpeechRecognition();
        } else if ('SpeechRecognition' in window) {
            this.recognition = new SpeechRecognition();
        }

        if (this.recognition) {
            this.recognition.continuous = false;
            this.recognition.interimResults = false;
            this.recognition.lang = this.currentLanguage;
            this.recognition.maxAlternatives = 1;
        }

        // Initialize Speech Synthesis
        if ('speechSynthesis' in window) {
            this.synthesis = window.speechSynthesis;
        }
    }

    /**
     * Set language for speech recognition and synthesis
     */
    setLanguage(language) {
        this.currentLanguage = language;
        if (this.recognition) {
            this.recognition.lang = language;
        }
    }

    /**
     * Get available voices for current language
     */
    getAvailableVoices() {
        if (!this.synthesis) return [];
        
        const voices = this.synthesis.getVoices();
        const languageCode = this.currentLanguage.split('-')[0];
        
        return voices.filter(voice => 
            voice.lang.startsWith(languageCode) || 
            voice.lang.startsWith(this.currentLanguage)
        );
    }

    /**
     * Generate questions based on form fields
     */
    generateQuestions(fields) {
        const questions = [];
        const questionTemplates = this.getQuestionTemplates();
        
        // Group related fields
        const fieldGroups = this.groupFields(fields);
        
        for (const group of fieldGroups) {
            for (const field of group.fields) {
                const template = questionTemplates[field.type] || questionTemplates.default;
                const question = {
                    id: field.id || field.name || field.selector,
                    field: field,
                    text: this.formatQuestion(template, field),
                    type: field.type,
                    required: field.required,
                    group: group.name
                };
                questions.push(question);
            }
        }
        
        return questions;
    }

    /**
     * Get question templates for different languages
     */
    getQuestionTemplates() {
        const templates = {
            'en-US': {
                name: "What's your full name?",
                firstName: "What's your first name?",
                lastName: "What's your last name?",
                email: "What's your email address?",
                phone: "What's your phone number?",
                address: "What's your street address?",
                city: "Which city do you live in?",
                state: "What state or province are you in?",
                zipCode: "What's your postal or ZIP code?",
                country: "Which country are you from?",
                company: "What company do you work for?",
                jobTitle: "What's your job title?",
                website: "What's your website URL?",
                date: "Please provide the date",
                age: "How old are you?",
                default: "Please provide information for {label}"
            },
            'es-ES': {
                name: "¿Cuál es tu nombre completo?",
                firstName: "¿Cuál es tu nombre?",
                lastName: "¿Cuál es tu apellido?",
                email: "¿Cuál es tu dirección de correo electrónico?",
                phone: "¿Cuál es tu número de teléfono?",
                address: "¿Cuál es tu dirección?",
                city: "¿En qué ciudad vives?",
                state: "¿En qué estado o provincia estás?",
                zipCode: "¿Cuál es tu código postal?",
                country: "¿De qué país eres?",
                company: "¿Para qué empresa trabajas?",
                jobTitle: "¿Cuál es tu puesto de trabajo?",
                website: "¿Cuál es la URL de tu sitio web?",
                date: "Por favor proporciona la fecha",
                age: "¿Cuántos años tienes?",
                default: "Por favor proporciona información para {label}"
            },
            'fr-FR': {
                name: "Quel est votre nom complet?",
                firstName: "Quel est votre prénom?",
                lastName: "Quel est votre nom de famille?",
                email: "Quelle est votre adresse e-mail?",
                phone: "Quel est votre numéro de téléphone?",
                address: "Quelle est votre adresse?",
                city: "Dans quelle ville habitez-vous?",
                state: "Dans quel état ou province êtes-vous?",
                zipCode: "Quel est votre code postal?",
                country: "De quel pays venez-vous?",
                company: "Pour quelle entreprise travaillez-vous?",
                jobTitle: "Quel est votre titre de poste?",
                website: "Quelle est l'URL de votre site web?",
                date: "Veuillez fournir la date",
                age: "Quel âge avez-vous?",
                default: "Veuillez fournir des informations pour {label}"
            },
            'de-DE': {
                name: "Wie ist Ihr vollständiger Name?",
                firstName: "Wie ist Ihr Vorname?",
                lastName: "Wie ist Ihr Nachname?",
                email: "Wie lautet Ihre E-Mail-Adresse?",
                phone: "Wie lautet Ihre Telefonnummer?",
                address: "Wie lautet Ihre Adresse?",
                city: "In welcher Stadt wohnen Sie?",
                state: "In welchem Bundesland sind Sie?",
                zipCode: "Wie lautet Ihre Postleitzahl?",
                country: "Aus welchem Land kommen Sie?",
                company: "Für welches Unternehmen arbeiten Sie?",
                jobTitle: "Was ist Ihr Jobtitel?",
                website: "Wie lautet die URL Ihrer Website?",
                date: "Bitte geben Sie das Datum an",
                age: "Wie alt sind Sie?",
                default: "Bitte geben Sie Informationen für {label} an"
            }
        };
        
        const languageCode = this.currentLanguage.split('-')[0];
        return templates[this.currentLanguage] || templates[languageCode] || templates['en-US'];
    }

    /**
     * Group related fields together
     */
    groupFields(fields) {
        const groups = [
            {
                name: 'personal',
                fields: [],
                types: ['name', 'firstName', 'lastName', 'email', 'phone', 'age']
            },
            {
                name: 'address',
                fields: [],
                types: ['address', 'city', 'state', 'zipCode', 'country']
            },
            {
                name: 'work',
                fields: [],
                types: ['company', 'jobTitle', 'website']
            },
            {
                name: 'other',
                fields: [],
                types: []
            }
        ];
        
        // Categorize fields into groups
        for (const field of fields) {
            let assigned = false;
            for (const group of groups) {
                if (group.types.includes(field.type)) {
                    group.fields.push(field);
                    assigned = true;
                    break;
                }
            }
            if (!assigned) {
                groups[groups.length - 1].fields.push(field);
            }
        }
        
        // Return only groups that have fields
        return groups.filter(group => group.fields.length > 0);
    }

    /**
     * Format question with field information
     */
    formatQuestion(template, field) {
        const label = field.label || field.placeholder || field.name || 'this field';
        return template.replace('{label}', label);
    }

    /**
     * Start voice conversation for form filling
     */
    async startConversation(fields, callbacks = {}) {
        if (this.conversationActive) {
            throw new Error('Conversation already in progress');
        }
        
        this.questions = this.generateQuestions(fields);
        this.responses = {};
        this.currentQuestionIndex = 0;
        this.conversationActive = true;
        
        // Set callbacks
        this.onQuestionComplete = callbacks.onQuestionComplete || (() => {});
        this.onConversationComplete = callbacks.onConversationComplete || (() => {});
        this.onError = callbacks.onError || (() => {});
        this.onProgress = callbacks.onProgress || (() => {});
        
        if (this.questions.length === 0) {
            this.onError('No questions generated from form fields');
            return;
        }
        
        // Start with first question
        await this.askCurrentQuestion();
    }

    /**
     * Ask the current question
     */
    async askCurrentQuestion() {
        if (!this.conversationActive || this.currentQuestionIndex >= this.questions.length) {
            return this.completeConversation();
        }
        
        const question = this.questions[this.currentQuestionIndex];
        
        try {
            // Update progress
            this.onProgress({
                current: this.currentQuestionIndex + 1,
                total: this.questions.length,
                question: question.text,
                field: question.field
            });
            
            // Speak the question
            await this.textToSpeech(question.text);
            
            // Wait a moment then start listening
            setTimeout(() => {
                this.listenForResponse(question);
            }, 500);
            
        } catch (error) {
            console.error('Error asking question:', error);
            this.onError(`Error asking question: ${error.message}`);
        }
    }

    /**
     * Listen for user response with improved UX
     */
    async listenForResponse(question) {
        try {
            // Ensure any previous speech is completely finished
            if (this.synthesis) {
                this.synthesis.cancel();
                await new Promise(resolve => setTimeout(resolve, 200));
            }
            
            // Play beep tone and give instruction
            await this.textToSpeech("Please say your answer after the beep, then click 'Done Speaking' when finished.");
            
            // Wait a moment to ensure TTS is completely finished
            await new Promise(resolve => setTimeout(resolve, 300));
            
            // Play beep tone
            await this.playBeepTone();
            
            // Wait a moment after beep before starting recognition
            await new Promise(resolve => setTimeout(resolve, 200));
            
            // Start listening with longer timeout
            const response = await this.speechToTextWithButton();
            
            if (response && response.trim()) {
                // Confirm what was heard
                await this.textToSpeech(`I heard: ${response}. Is that correct?`);
                
                // Process the response
                const processedData = this.processResponse(response, question);
                
                // Store response
                this.responses[question.id] = {
                    question: question.text,
                    response: response,
                    processedData: processedData,
                    field: question.field
                };
                
                // Notify question completion
                this.onQuestionComplete({
                    question: question,
                    response: response,
                    processedData: processedData
                });
                
                // Move to next question
                this.currentQuestionIndex++;
                
                // Small delay before next question
                setTimeout(() => {
                    this.askCurrentQuestion();
                }, 1500);
                
            } else {
                // No response detected, ask again
                await this.textToSpeech("I didn't hear anything. Let's try again.");
                setTimeout(() => {
                    this.listenForResponse(question);
                }, 1000);
            }
            
        } catch (error) {
            console.error('Error listening for response:', error);
            
            // Ensure speech synthesis is stopped on error
            if (this.synthesis) {
                this.synthesis.cancel();
            }
            
            // Give user option to retry or skip
            try {
                await this.textToSpeech("I had trouble hearing you. Let's try the next question.");
            } catch (ttsError) {
                console.error('Error with error message TTS:', ttsError);
            }
            
            // Skip to next question
            this.currentQuestionIndex++;
            setTimeout(() => {
                this.askCurrentQuestion();
            }, 1000);
        }
    }

    /**
     * Play a beep tone to indicate start of recording
     */
    async playBeepTone() {
        return new Promise((resolve) => {
            // Create audio context for beep
            const audioContext = new (window.AudioContext || window.webkitAudioContext)();
            const oscillator = audioContext.createOscillator();
            const gainNode = audioContext.createGain();
            
            oscillator.connect(gainNode);
            gainNode.connect(audioContext.destination);
            
            oscillator.frequency.value = 800; // 800 Hz beep
            oscillator.type = 'sine';
            
            gainNode.gain.setValueAtTime(0.3, audioContext.currentTime);
            gainNode.gain.exponentialRampToValueAtTime(0.01, audioContext.currentTime + 0.3);
            
            oscillator.start(audioContext.currentTime);
            oscillator.stop(audioContext.currentTime + 0.3);
            
            setTimeout(resolve, 400);
        });
    }

    /**
     * Request microphone permission
     */
    async requestMicrophonePermission() {
        try {
            // Request microphone access through getUserMedia to trigger permission prompt
            const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
            stream.getTracks().forEach(track => track.stop()); // Stop the stream immediately
            return true;
        } catch (error) {
            console.error('Error requesting microphone permission:', error.name, error.message, error);
            if (error.name === 'NotAllowedError') {
                throw new Error('Microphone access denied. Please allow microphone access and try again.');
            } else if (error.name === 'NotFoundError') {
                throw new Error('No microphone found. Please connect a microphone and try again.');
            } else if (error.name === 'NotSupportedError') {
                throw new Error('Microphone access is not supported in this browser.');
            } else if (error.name === 'SecurityError') {
                throw new Error('Microphone access blocked due to security restrictions.');
            } else {
                throw new Error(`Microphone permission error: ${error.message || 'Unknown error'}`);
            }
        }
    }

    /**
     * Speech to text with user-controlled "Done Speaking" button
     */
    async speechToTextWithButton() {
        return new Promise(async (resolve, reject) => {
            if (!this.recognition) {
                reject(new Error('Speech recognition not supported'));
                return;
            }

            console.log('Starting speechToTextWithButton...');

            // Reset recognition state to prevent conflicts
            await this.resetRecognitionState();

            let finalTranscript = '';
            let isListening = true;
            let recognitionStarted = false;
            
            // Configure recognition for continuous listening
            this.recognition.continuous = true;
            this.recognition.interimResults = true;
            this.recognition.lang = this.currentLanguage;
            
            // Clear any existing event handlers to prevent conflicts
            this.recognition.onresult = null;
            this.recognition.onerror = null;
            this.recognition.onend = null;
            this.recognition.onstart = null;
            
            // Show "Done Speaking" button first
            console.log('Showing Done Speaking button...');
            this.showDoneSpeakingButton(() => {
                console.log('Done Speaking button clicked');
                isListening = false;
                recognitionStarted = false;
                this.stopRecognitionSafely();
                this.hideDoneSpeakingButton();
                resolve(finalTranscript.trim());
            });

            // Set up recognition event handlers
            this.recognition.onstart = () => {
                console.log('Speech recognition started successfully');
                recognitionStarted = true;
            };

            this.recognition.onresult = (event) => {
                if (!isListening) return;
                
                let interimTranscript = '';
                
                for (let i = event.resultIndex; i < event.results.length; i++) {
                    const transcript = event.results[i][0].transcript;
                    if (event.results[i].isFinal) {
                        finalTranscript += transcript + ' ';
                        console.log('Final transcript:', transcript);
                    } else {
                        interimTranscript += transcript;
                    }
                }
                
                // Update UI with current transcript
                const displayText = (finalTranscript + interimTranscript).trim();
                this.updateTranscriptDisplay(displayText || 'Listening...');
            };

            this.recognition.onerror = (event) => {
                console.error('Speech recognition error:', event.error, event);
                recognitionStarted = false;
                this.hideDoneSpeakingButton();
                
                if (event.error === 'no-speech') {
                    console.log('No speech detected, returning empty result');
                    resolve(finalTranscript.trim());
                } else if (event.error === 'not-allowed') {
                    reject(new Error('Microphone access denied. Please allow microphone access in your browser settings and try again.'));
                } else if (event.error === 'network') {
                    reject(new Error('Network error. Please check your internet connection and try again.'));
                } else if (event.error === 'aborted') {
                    console.log('Speech recognition was aborted');
                    resolve(finalTranscript.trim());
                } else {
                    reject(new Error(`Speech recognition error: ${event.error}`));
                }
            };

            this.recognition.onend = () => {
                console.log('Speech recognition ended, isListening:', isListening, 'recognitionStarted:', recognitionStarted);
                recognitionStarted = false;
                
                if (isListening) {
                    // Recognition ended unexpectedly, try to restart after a short delay
                    console.log('Recognition ended unexpectedly, attempting restart...');
                    setTimeout(() => {
                        if (isListening && !recognitionStarted) {
                            try {
                                console.log('Restarting speech recognition...');
                                this.recognition.start();
                            } catch (e) {
                                console.error('Error restarting recognition:', e);
                                this.hideDoneSpeakingButton();
                                resolve(finalTranscript.trim());
                            }
                        }
                    }, 100);
                }
            };

            // Request microphone permission explicitly first
            try {
                console.log('Requesting microphone permission...');
                await this.requestMicrophonePermission();
                console.log('Microphone permission granted');
            } catch (error) {
                console.error('Microphone permission denied:', error);
                this.hideDoneSpeakingButton();
                reject(new Error('Microphone access denied. Please allow microphone access in your browser settings and try again.'));
                return;
            }

            // Start recognition after permission is granted
            try {
                console.log('Starting speech recognition...');
                this.recognition.start();
            } catch (error) {
                console.error('Error starting speech recognition:', error);
                this.hideDoneSpeakingButton();
                
                if (error.name === 'InvalidStateError') {
                    // Recognition is already running, try to stop and restart
                    console.log('Recognition already running, resetting...');
                    await this.resetRecognitionState();
                    setTimeout(() => {
                        try {
                            this.recognition.start();
                        } catch (e) {
                            reject(new Error(`Failed to start speech recognition after reset: ${e.message}`));
                        }
                    }, 100);
                } else {
                    reject(new Error(`Failed to start speech recognition: ${error.message}`));
                }
            }
        });
    }

    /**
     * Show "Done Speaking" button in the popup
     */
    showDoneSpeakingButton(onDone) {
        // This will be called by the popup to show the button
        if (this.onShowDoneButton) {
            this.onShowDoneButton(onDone);
        }
    }

    /**
     * Hide "Done Speaking" button
     */
    hideDoneSpeakingButton() {
        if (this.onHideDoneButton) {
            this.onHideDoneButton();
        }
    }

    /**
     * Update transcript display
     */
    updateTranscriptDisplay(transcript) {
        if (this.onUpdateTranscript) {
            this.onUpdateTranscript(transcript);
        }
    }

    /**
     * Reset recognition state to prevent conflicts
     */
    async resetRecognitionState() {
        if (!this.recognition) return;
        
        try {
            // Stop any ongoing recognition
            this.recognition.stop();
            
            // Clear all event handlers
            this.recognition.onresult = null;
            this.recognition.onerror = null;
            this.recognition.onend = null;
            this.recognition.onstart = null;
            
            // Wait a moment for cleanup
            await new Promise(resolve => setTimeout(resolve, 100));
            
            console.log('Recognition state reset successfully');
        } catch (error) {
            console.log('Recognition reset error (expected):', error.message);
        }
    }

    /**
     * Safely stop speech recognition
     */
    stopRecognitionSafely() {
        if (!this.recognition) return;
        
        try {
            console.log('Stopping speech recognition safely...');
            this.recognition.stop();
        } catch (error) {
            console.log('Error stopping recognition (expected):', error.message);
        }
    }

    /**
     * Set UI callback functions
     */
    setUICallbacks(callbacks) {
        this.onShowDoneButton = callbacks.onShowDoneButton;
        this.onHideDoneButton = callbacks.onHideDoneButton;
        this.onUpdateTranscript = callbacks.onUpdateTranscript;
    }

    /**
     * Process user response based on field type
     */
    processResponse(response, question) {
        const fieldType = question.type;
        const cleanResponse = response.trim().toLowerCase();
        
        switch (fieldType) {
            case 'email':
                return this.extractEmail(response);
            case 'phone':
                return this.extractPhone(response);
            case 'name':
            case 'firstName':
            case 'lastName':
                return this.extractName(response);
            case 'address':
                return this.extractAddress(response);
            case 'city':
            case 'state':
            case 'country':
                return this.extractLocation(response);
            case 'zipCode':
                return this.extractZipCode(response);
            case 'age':
                return this.extractNumber(response);
            case 'date':
                return this.extractDate(response);
            default:
                return response.trim();
        }
    }

    /**
     * Extract email from response
     */
    extractEmail(response) {
        const emailRegex = /\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Z|a-z]{2,}\b/;
        const match = response.match(emailRegex);
        return match ? match[0] : response.trim();
    }

    /**
     * Extract phone number from response
     */
    extractPhone(response) {
        // Remove common words and extract numbers
        const cleaned = response.replace(/[^\d\s\-\(\)\+\.]/g, '');
        const phoneRegex = /[\d\s\-\(\)\+\.]{10,}/;
        const match = cleaned.match(phoneRegex);
        return match ? match[0].trim() : response.trim();
    }

    /**
     * Extract name from response
     */
    extractName(response) {
        // Remove common prefixes and clean up
        const cleaned = response
            .replace(/^(my name is|i am|call me|i'm)\s+/i, '')
            .replace(/[^\w\s]/g, '')
            .trim();
        
        // Capitalize first letter of each word
        return cleaned.replace(/\b\w/g, l => l.toUpperCase());
    }

    /**
     * Extract address from response
     */
    extractAddress(response) {
        return response
            .replace(/^(my address is|i live at|address is)\s+/i, '')
            .trim();
    }

    /**
     * Extract location (city, state, country)
     */
    extractLocation(response) {
        const cleaned = response
            .replace(/^(i live in|i'm in|i'm from|from)\s+/i, '')
            .replace(/[^\w\s]/g, '')
            .trim();
        
        return cleaned.replace(/\b\w/g, l => l.toUpperCase());
    }

    /**
     * Extract ZIP code from response
     */
    extractZipCode(response) {
        const zipRegex = /\b\d{5}(-\d{4})?\b|\b[A-Z]\d[A-Z]\s?\d[A-Z]\d\b/;
        const match = response.match(zipRegex);
        return match ? match[0] : response.replace(/[^\w\d]/g, '');
    }

    /**
     * Extract number from response
     */
    extractNumber(response) {
        const numberRegex = /\d+/;
        const match = response.match(numberRegex);
        return match ? match[0] : response.trim();
    }

    /**
     * Extract date from response
     */
    extractDate(response) {
        // Try to parse various date formats
        const dateRegex = /\d{1,2}[-\/]\d{1,2}[-\/]\d{4}|\d{4}[-\/]\d{1,2}[-\/]\d{1,2}/;
        const match = response.match(dateRegex);
        return match ? match[0] : response.trim();
    }

    /**
     * Complete the conversation
     */
    completeConversation() {
        this.conversationActive = false;
        
        // Provide completion message
        this.textToSpeech("Thank you! I've collected all the information. Let me fill out the form for you.");
        
        // Call completion callback with all responses
        this.onConversationComplete({
            responses: this.responses,
            totalQuestions: this.questions.length,
            completedQuestions: Object.keys(this.responses).length
        });
    }

    /**
     * Stop current conversation
     */
    stopConversation() {
        this.conversationActive = false;
        this.currentQuestionIndex = 0;
        this.questions = [];
        this.responses = {};
        
        if (this.synthesis) {
            this.synthesis.cancel();
        }
    }

    /**
     * Skip current question
     */
    skipCurrentQuestion() {
        if (this.conversationActive && this.currentQuestionIndex < this.questions.length) {
            this.currentQuestionIndex++;
            this.askCurrentQuestion();
        }
    }

    /**
     * Repeat current question
     */
    repeatCurrentQuestion() {
        if (this.conversationActive && this.currentQuestionIndex < this.questions.length) {
            this.askCurrentQuestion();
        }
    }

    /**
     * Convert text to speech
     */
    async textToSpeech(text, options = {}) {
        return new Promise((resolve, reject) => {
            if (!this.synthesis) {
                reject(new Error('Speech synthesis not supported'));
                return;
            }

            // Cancel any ongoing speech
            this.synthesis.cancel();

            const utterance = new SpeechSynthesisUtterance(text);
            utterance.lang = options.language || this.currentLanguage;
            utterance.rate = options.rate || 0.9;
            utterance.pitch = options.pitch || 1.0;
            utterance.volume = options.volume || 1.0;

            // Try to find a good voice for the language
            const voices = this.getAvailableVoices();
            if (voices.length > 0) {
                // Prefer female voices for better clarity
                const femaleVoice = voices.find(v => v.name.toLowerCase().includes('female') || v.name.toLowerCase().includes('woman'));
                utterance.voice = femaleVoice || voices[0];
            }

            utterance.onend = () => resolve();
            utterance.onerror = (event) => {
                console.error('Speech synthesis error:', event.error, event);
                // Don't reject for interrupted errors as they're common when canceling speech
                if (event.error === 'interrupted' || event.error === 'canceled') {
                    resolve(); // Treat as successful completion
                } else {
                    reject(new Error(`Speech synthesis error: ${event.error}`));
                }
            };

            try {
                this.synthesis.speak(utterance);
            } catch (error) {
                console.error('Error starting speech synthesis:', error);
                reject(new Error(`Failed to start speech synthesis: ${error.message}`));
            }
        });
    }

    /**
     * Convert speech to text
     */
    async speechToText() {
        return new Promise((resolve, reject) => {
            if (!this.recognition) {
                reject(new Error('Speech recognition not supported'));
                return;
            }

            this.recognition.onresult = (event) => {
                const transcript = event.results[0][0].transcript;
                resolve(transcript);
            };

            this.recognition.onerror = (event) => {
                reject(new Error(`Speech recognition error: ${event.error}`));
            };

            this.recognition.onend = () => {
                // Recognition ended without result
            };

            this.recognition.start();
        });
    }

    /**
     * Check if speech recognition is supported
     */
    isSpeechRecognitionSupported() {
        return !!(this.recognition || 'webkitSpeechRecognition' in window || 'SpeechRecognition' in window);
    }

    /**
     * Check if speech synthesis is supported
     */
    isSpeechSynthesisSupported() {
        return !!this.synthesis;
    }

    /**
     * Get conversation progress
     */
    getProgress() {
        return {
            active: this.conversationActive,
            current: this.currentQuestionIndex + 1,
            total: this.questions.length,
            completed: Object.keys(this.responses).length,
            responses: this.responses
        };
    }

    /**
     * Clean up resources
     */
    cleanup() {
        this.stopConversation();
        
        if (this.synthesis) {
            this.synthesis.cancel();
        }
    }
}

// Export for use in other modules
if (typeof module !== 'undefined' && module.exports) {
    module.exports = VoiceManager;
} else {
    window.VoiceManager = VoiceManager;
}
