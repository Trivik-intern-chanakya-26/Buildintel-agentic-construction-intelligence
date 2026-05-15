document.addEventListener("click", function (e) {
    const btn = e.target.closest("#generateDossierBtn");
    if (!btn) return;
    window.generateDossier();
});

/**
 * Unified Executive Dossier Generation Sequence
 */
/**
 * Unified Executive Dossier Generation Sequence (Hardened)
 */
window.generateDossier = async function() {
    const btn = document.getElementById("generateDossierBtn");
    const overlay = document.getElementById("generationOverlay");
    const statusText = document.getElementById("genStatus");
    
    if (!overlay || !btn) return;

    // Prevent multiple clicks
    btn.disabled = true;
    btn.style.opacity = "0.7";
    btn.style.cursor = "not-allowed";

    // Show Loader
    overlay.classList.add("active");
    if (statusText) {
        statusText.innerText = "Assembling Dossier";
        statusText.style.color = ""; // Reset color
    }

    console.log("[REPORTS] Starting PDF generation sequence...");

    try {
        const selectedProject = localStorage.getItem("selectedProjectName") || null;
        const aiInsights = window.appState?.lastAIResponse || null;

        console.log("[REPORTS] Calling backend /generate-report...");
        
        const response = await fetch(`${API_BASE_URL}/generate-report`, {
            method: 'POST',
            headers: { 
                'Accept': 'application/pdf',
                'Content-Type': 'application/json'
            },
            body: JSON.stringify({
                selected_project: selectedProject,
                ai_insights: aiInsights
            })
        });

        if (!response.ok) {
            const errorText = await response.text();
            console.error("[REPORTS] Backend Error:", errorText);
            throw new Error(`Server Error: ${response.status}`);
        }
        
        console.log("[REPORTS] Received successful response. Downloading blob...");
        const blob = await response.blob();
        
        if (blob.size === 0) throw new Error("Generated PDF is empty.");

        const url = window.URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.style.display = 'none';
        a.href = url;
        a.download = `BuildIntel_Strategic_Report.pdf`;
        document.body.appendChild(a);
        a.click();
        
        // Clean up
        setTimeout(() => {
            window.URL.revokeObjectURL(url);
            document.body.removeChild(a);
        }, 100);
        
        console.log("[REPORTS] PDF successfully delivered.");
        
        // Success state
        if (statusText) statusText.innerText = "Dossier Delivered";
        
        setTimeout(() => {
            overlay.classList.remove("active");
            btn.disabled = false;
            btn.style.opacity = "";
            btn.style.cursor = "";
        }, 1500);

    } catch (err) {
        console.error("[REPORTS] PDF Export Engine Failure:", err);
        
        if (statusText) {
            statusText.innerText = "Export Failed. Retry.";
            statusText.style.color = "#ef4444";
        }
        
        setTimeout(() => {
            overlay.classList.remove("active");
            btn.disabled = false;
            btn.style.opacity = "";
            btn.style.cursor = "";
            if (statusText) statusText.style.color = "";
        }, 3000);
    }
};

// Update Last Index Date on Load
function updateIndexDate() {
    const dateEl = document.getElementById("lastIndexDate");
    if (dateEl) {
        dateEl.innerText = new Date().toLocaleDateString('en-US', { 
            month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' 
        });
    }
}

// Re-initialize when view changes
window.addEventListener('viewChanged', (e) => {
    if (e.detail.view === 'reports') {
        updateIndexDate();
    }
});
