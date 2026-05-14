const API_BASE_URL = 'http://localhost:8000'; // Hardcoded as requested

const Api = {
    async handleRequest(method, endpoint, body = null) {
        const url = `${API_BASE_URL}${endpoint}`;
        console.log(`[API Request] ${method} ${url}`);
        
        const options = {
            method: method,
            headers: {}
        };

        if (body instanceof FormData) {
            options.body = body;
        } else if (body) {
            options.headers['Content-Type'] = 'application/json';
            options.body = JSON.stringify(body);
        }

        try {
            const response = await fetch(url, options);
            console.log(`[API Response] ${response.status} from ${endpoint}`);
            
            if (!response.ok) {
                const errorData = await response.json().catch(() => ({}));
                console.error("[API ERROR DATA]", errorData);
                throw new Error(errorData.detail || `Server error: ${response.status}`);
            }
            
            return await response.json();
        } catch (error) {
            console.error(`[API Error] ${error.message}`);
            if (error.message.includes('Failed to fetch')) {
                throw new Error("Unable to connect to the backend server. Please ensure it is running on port 8000.");
            }
            throw error;
        }
    },

    async uploadDataset(file) {
        const formData = new FormData();
        formData.append('file', file);
        return await this.handleRequest('POST', '/upload', formData);
    },

    async getProcessedData() {
        return await this.handleRequest('GET', '/process');
    },

    async getKPIData() {
        return await this.handleRequest('GET', '/kpi');
    }
};
