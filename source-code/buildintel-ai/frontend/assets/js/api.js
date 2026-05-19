const API_BASE_URL = 'http://localhost:8001'; // Hardcoded as requested

const Api = {
    async handleRequest(method, endpoint, body = null) {
        const url = `${API_BASE_URL}${endpoint}`;
        console.log(`[API] ${method} ${endpoint}`);
        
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
            
            if (!response.ok) {
                let errorMsg = `Server error: ${response.status}`;
                try {
                    const errorData = await response.json();
                    errorMsg = errorData.detail || errorMsg;
                } catch (e) {}
                throw new Error(errorMsg);
            }
            
            const contentType = response.headers.get("content-type");
            if (contentType && contentType.includes("application/json")) {
                return await response.json();
            }
            return response;
        } catch (error) {
            console.error(`[API Error] ${endpoint}: ${error.message}`);
            if (error.message.includes('Failed to fetch')) {
                throw new Error("Unable to connect to the BuildIntel AI backend. Please ensure the server is running on port 8001.");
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
    },

    async getIntelligenceData() {
        return await this.handleRequest('GET', '/intelligence-data');
    }
};
