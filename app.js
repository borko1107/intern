// Конфигурация на ArcGIS Geocoding Service
const ARCGIS_CONFIG = {
    SUGGEST_URL: 'https://geocode.arcgis.com/arcgis/rest/services/World/GeocodeServer/suggest',
    FIND_CANDIDATES_URL: 'https://geocode.arcgis.com/arcgis/rest/services/World/GeocodeServer/findAddressCandidates',
    DEFAULT_PARAMS: {
        f: 'json',
        countryCode: 'BGR', // Фокус върху България
        maxSuggestions: 8,
        maxLocations: 10
    }
};

// Главен обект на приложението
const AddressSearchApp = {
    // DOM елементи
    elements: {
        addressInput: null,
        suggestionsContainer: null,
        resultsContainer: null,
        resultsTitle: null,
        resultsCount: null,
        clearBtn: null,
        loadingIndicator: null,
        errorMessage: null
    },
    
    // Променливи за състоянието
    state: {
        currentSuggestions: [],
        currentResults: [],
        lastSearchText: '',
        debounceTimer: null,
        isFetching: false
    },
    
    // Инициализация на приложението
    init() {
        this.cacheElements();
        this.bindEvents();
        this.render();
    },
    
    // Кеширане на DOM елементи
    cacheElements() {
        this.elements.addressInput = document.getElementById('address-input');
        this.elements.suggestionsContainer = document.getElementById('suggestions-container');
        this.elements.resultsContainer = document.getElementById('results-container');
        this.elements.resultsTitle = document.getElementById('results-title');
        this.elements.resultsCount = document.getElementById('results-count');
        this.elements.clearBtn = document.getElementById('clear-btn');
        this.elements.loadingIndicator = document.getElementById('loading-indicator');
        this.elements.errorMessage = document.getElementById('error-message');
    },
    
    // Свързване на събития
    bindEvents() {
        // Събитие за въвеждане в полето за търсене
        this.elements.addressInput.addEventListener('input', (e) => {
            this.handleInput(e.target.value);
        });
        
        // Събитие за фокус в полето за търсене
        this.elements.addressInput.addEventListener('focus', () => {
            if (this.state.currentSuggestions.length > 0) {
                this.showSuggestions();
            }
        });
        
        // Събитие за натискане на клавиш
        this.elements.addressInput.addEventListener('keydown', (e) => {
            if (e.key === 'Enter') {
                this.performSearch(e.target.value);
                this.hideSuggestions();
            } else if (e.key === 'Escape') {
                this.hideSuggestions();
            }
        });
        
        // Събитие за бутона за изчистване
        this.elements.clearBtn.addEventListener('click', () => {
            this.clearSearch();
        });
        
        // Събитие за клик извън контейнера със предложения
        document.addEventListener('click', (e) => {
            if (!this.elements.suggestionsContainer.contains(e.target) && 
                e.target !== this.elements.addressInput) {
                this.hideSuggestions();
            }
        });
    },
    
    // Обработка на въвеждането в полето за търсене
    handleInput(searchText) {
        // Показване/скриване на бутона за изчистване
        if (searchText.length > 0) {
            this.elements.clearBtn.classList.remove('hidden');
        } else {
            this.elements.clearBtn.classList.add('hidden');
            this.hideSuggestions();
            this.clearResults();
            return;
        }
        
        // Ако текста не се е променил, не правим нищо
        if (searchText === this.state.lastSearchText) return;
        
        this.state.lastSearchText = searchText;
        
        // Използване на debounce за оптимизация на заявките
        clearTimeout(this.state.debounceTimer);
        
        // Ако текстът е твърде кратък, не правим заявка
        if (searchText.length < 2) {
            this.clearSuggestions();
            return;
        }
        
        this.state.debounceTimer = setTimeout(() => {
            this.fetchSuggestions(searchText);
        }, 300);
    },
    
    // Извличане на предложения от ArcGIS
    async fetchSuggestions(searchText) {
        if (this.state.isFetching) return;
        
        try {
            this.state.isFetching = true;
            
            const params = new URLSearchParams({
                ...ARCGIS_CONFIG.DEFAULT_PARAMS,
                text: searchText,
                maxSuggestions: ARCGIS_CONFIG.DEFAULT_PARAMS.maxSuggestions
            });
            
            const response = await fetch(`${ARCGIS_CONFIG.SUGGEST_URL}?${params}`);
            
            if (!response.ok) {
                throw new Error(`HTTP грешка: ${response.status}`);
            }
            
            const data = await response.json();
            
            if (data.suggestions && data.suggestions.length > 0) {
                this.state.currentSuggestions = data.suggestions;
                this.renderSuggestions();
                this.showSuggestions();
            } else {
                this.clearSuggestions();
            }
        } catch (error) {
            console.error('Грешка при извличане на предложения:', error);
            this.clearSuggestions();
        } finally {
            this.state.isFetching = false;
        }
    },
    
    // Извършване на пълно търсене
    async performSearch(searchText) {
        if (!searchText || searchText.trim().length === 0) return;
        
        this.showLoading();
        this.hideError();
        this.hideSuggestions();
        
        try {
            const params = new URLSearchParams({
                ...ARCGIS_CONFIG.DEFAULT_PARAMS,
                SingleLine: `${searchText}, България`,
                maxLocations: ARCGIS_CONFIG.DEFAULT_PARAMS.maxLocations
            });
            
            const response = await fetch(`${ARCGIS_CONFIG.FIND_CANDIDATES_URL}?${params}`);
            
            if (!response.ok) {
                throw new Error(`HTTP грешка: ${response.status}`);
            }
            
            const data = await response.json();
            
            if (data.candidates && data.candidates.length > 0) {
                this.state.currentResults = data.candidates;
                this.renderResults();
            } else {
                this.showNoResults();
            }
        } catch (error) {
            console.error('Грешка при търсене на адреси:', error);
            this.showError();
        } finally {
            this.hideLoading();
        }
    },
    
    // Изчистване на резултатите от търсенето
    clearSearch() {
        this.elements.addressInput.value = '';
        this.elements.addressInput.focus();
        this.elements.clearBtn.classList.add('hidden');
        this.clearSuggestions();
        this.clearResults();
        this.hideError();
    },
    
    // Изчистване на предложенията
    clearSuggestions() {
        this.state.currentSuggestions = [];
        this.renderSuggestions();
        this.hideSuggestions();
    },
    
    // Изчистване на резултатите
    clearResults() {
        this.state.currentResults = [];
        this.renderResults();
    },
    
    // Показване на индикатор за зареждане
    showLoading() {
        this.elements.loadingIndicator.classList.remove('hidden');
        this.elements.resultsContainer.classList.add('hidden');
    },
    
    // Скриване на индикатор за зареждане
    hideLoading() {
        this.elements.loadingIndicator.classList.add('hidden');
        this.elements.resultsContainer.classList.remove('hidden');
    },
    
    // Показване на съобщение за грешка
    showError() {
        this.elements.errorMessage.classList.remove('hidden');
    },
    
    // Скриване на съобщение за грешка
    hideError() {
        this.elements.errorMessage.classList.add('hidden');
    },
    
    // Показване на предложенията
    showSuggestions() {
        this.elements.suggestionsContainer.classList.add('active');
    },
    
    // Скриване на предложенията
    hideSuggestions() {
        this.elements.suggestionsContainer.classList.remove('active');
    },
    
    // Показване на състояние без резултати
    showNoResults() {
        this.state.currentResults = [];
        this.renderResults();
    },
    
    // Рендиране на предложенията
    renderSuggestions() {
        const container = this.elements.suggestionsContainer;
        
        if (this.state.currentSuggestions.length === 0) {
            container.innerHTML = '';
            return;
        }
        
        const suggestionsHTML = this.state.currentSuggestions.map(suggestion => {
            // Форматиране на текста на предложението
            const text = suggestion.text || '';
            let mainText = text;
            let contextText = '';
            
            // Ако има context, извличаме град/регион
            if (suggestion.magicKey && suggestion.magicKey.includes(':')) {
                const parts = text.split(',');
                if (parts.length > 1) {
                    mainText = parts[0];
                    contextText = parts.slice(1).join(',').trim();
                }
            }
            
            return `
                <div class="suggestion-item" data-text="${text.replace(/"/g, '&quot;')}">
                    <i class="fas fa-map-marker-alt"></i>
                    <div class="suggestion-text">
                        <div class="suggestion-main">${mainText}</div>
                        ${contextText ? `<div class="suggestion-context">${contextText}</div>` : ''}
                    </div>
                </div>
            `;
        }).join('');
        
        container.innerHTML = suggestionsHTML;
        
        // Добавяне на събития към предложенията
        const suggestionItems = container.querySelectorAll('.suggestion-item');
        suggestionItems.forEach(item => {
            item.addEventListener('click', () => {
                const text = item.getAttribute('data-text');
                this.elements.addressInput.value = text;
                this.performSearch(text);
            });
        });
    },
    
    // Рендиране на резултатите
    renderResults() {
        const container = this.elements.resultsContainer;
        
        if (this.state.currentResults.length === 0) {
            container.innerHTML = `
                <div class="empty-state">
                    <i class="fas fa-map-marked-alt"></i>
                    <h3>Няма намерени резултати</h3>
                    <p>Въведете адрес в полето за търсене, за да започнете</p>
                </div>
            `;
            
            this.elements.resultsCount.textContent = '0';
            this.elements.resultsTitle.textContent = 'Намерени адреси';
            return;
        }
        
        // Актуализиране на брояча и заглавието
        this.elements.resultsCount.textContent = this.state.currentResults.length.toString();
        this.elements.resultsTitle.textContent = `Намерени адреси за "${this.state.lastSearchText}"`;
        
        // Създаване на HTML за резултатите
        const resultsHTML = this.state.currentResults.map(result => {
            const address = result.address || 'Няма информация за адрес';
            const locationType = this.getLocationType(result);
            const score = result.score || 0;
            const attributes = result.attributes || {};
            
            // Форматиране на местоположението
            let locationText = '';
            if (attributes.City || attributes.Region) {
                locationText = `${attributes.City || ''}${attributes.City && attributes.Region ? ', ' : ''}${attributes.Region || ''}`;
            }
            
            // Форматиране на координатите
            const coordinates = result.location ? 
                `Географска ширина: ${result.location.y.toFixed(6)}, Дължина: ${result.location.x.toFixed(6)}` : 
                'Няма информация за координати';
            
            return `
                <div class="result-card">
                    <div class="result-header">
                        <div class="result-title">${address}</div>
                        <div class="result-type">${locationType}</div>
                    </div>
                    
                    <div class="result-details">
                        <div class="result-detail">
                            <i class="fas fa-map-pin"></i>
                            <div class="result-address">${address}</div>
                        </div>
                        
                        ${locationText ? `
                        <div class="result-detail">
                            <i class="fas fa-city"></i>
                            <div class="result-location">${locationText}</div>
                        </div>
                        ` : ''}
                        
                        <div class="result-detail">
                            <i class="fas fa-globe-europe"></i>
                            <div class="result-location">${coordinates}</div>
                        </div>
                        
                        <div class="result-detail">
                            <i class="fas fa-chart-line"></i>
                            <div class="result-score">
                                <span>Точност: ${score}%</span>
                                <div class="score-bar">
                                    <div class="score-fill" style="width: ${score}%"></div>
                                </div>
                            </div>
                        </div>
                    </div>
                </div>
            `;
        }).join('');
        
        container.innerHTML = resultsHTML;
        
        // Добавяне на събития към картите с резултати
        const resultCards = container.querySelectorAll('.result-card');
        resultCards.forEach((card, index) => {
            card.addEventListener('click', () => {
                this.handleResultClick(this.state.currentResults[index]);
            });
        });
    },
    
    // Обработка на клик върху резултат
    handleResultClick(result) {
        const address = result.address || 'Неизвестен адрес';
        const coords = result.location ? 
            `Географска ширина: ${result.location.y}, Дължина: ${result.location.x}` : 
            'Няма информация за координати';
        
        alert(`Адрес: ${address}\n${coords}\n\nМожете да използвате тези координати в картографски услуги като Google Maps.`);
    },
    
    // Определяне на типа на местоположението
    getLocationType(result) {
        if (!result.attributes) return 'Адрес';
        
        const attrs = result.attributes;
        
        if (attrs.Addr_type === 'POI') return 'Точка на интерес';
        if (attrs.Addr_type === 'StreetAddress') return 'Адрес на улица';
        if (attrs.Addr_type === 'Postal') return 'Пощенски код';
        if (attrs.PlaceName) return 'Място';
        
        return 'Адрес';
    },
    
    // Основно рендиране на приложението
    render() {
        // Инициализиране на начално състояние
        this.elements.clearBtn.classList.add('hidden');
        this.renderResults();
    }
};

// Инициализация на приложението, когато DOM е зареден
document.addEventListener('DOMContentLoaded', () => {
    AddressSearchApp.init();
});