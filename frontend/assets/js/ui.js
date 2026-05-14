const UI = {
    async loadComponent(targetId, componentPath) {
        const target = document.getElementById(targetId);
        if (!target) return;

        try {
            // STEP 1: DISABLE COMPONENT CACHE
            const response = await fetch(componentPath + "?v=" + new Date().getTime());
            const html = await response.text();
            
            // Add entrance animation class
            target.classList.remove('view-enter');
            target.innerHTML = html;
            
            // Trigger reflow to restart animation
            void target.offsetWidth;
            target.classList.add('view-enter');
            
        } catch (error) {
            console.error(`Failed to load component: ${componentPath}`, error);
        }
    },

    showNotification(message, type = 'info') {
        // Simple notification logic (could be expanded)
        const statusEl = document.getElementById('upload-status');
        if (statusEl) {
            statusEl.innerText = message;
            statusEl.style.color = type === 'error' ? 'var(--danger)' : 'var(--success)';
        }
    },

    setLoading(isLoading) {
        const app = document.getElementById('app');
        if (isLoading) {
            app.style.opacity = '0.5';
            app.style.pointerEvents = 'none';
        } else {
            app.style.opacity = '1';
            app.style.pointerEvents = 'auto';
        }
    },

    getThemeColor(colorVar) {
        return getComputedStyle(document.documentElement).getPropertyValue(colorVar).trim();
    },

    /**
     * STAGGERED ENTRANCE ANIMATION
     * Applies a cascading fade-in effect to a list of elements
     */
    staggerAnimate(selector, delayIncrement = 50) {
        const elements = document.querySelectorAll(selector);
        elements.forEach((el, index) => {
            el.style.opacity = '0';
            el.style.transform = 'translateY(10px)';
            el.style.transition = `opacity 0.4s ease ${index * delayIncrement}ms, transform 0.4s ease ${index * delayIncrement}ms`;
            
            requestAnimationFrame(() => {
                el.style.opacity = '1';
                el.style.transform = 'translateY(0)';
            });
        });
    },

    /**
     * SKELETON LOADING TOGGLE
     */
    toggleSkeleton(selector, show) {
        const elements = document.querySelectorAll(selector);
        elements.forEach(el => {
            if (show) {
                el.classList.add('skeleton');
                // Store original content if needed or just hide text
                el.dataset.originalColor = el.style.color;
                el.style.color = 'transparent';
                el.style.borderColor = 'transparent';
            } else {
                el.classList.remove('skeleton');
                el.style.color = el.dataset.originalColor || '';
                el.style.borderColor = '';
            }
        });
    }
};
