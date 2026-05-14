document.addEventListener("click", function (e) {
    const btn = e.target.closest("#generateDossierBtn");
    if (!btn) return;
    window.generateDossier();
});

/**
 * Unified Executive Dossier Generation Sequence
 */
window.generateDossier = async function() {
    const overlay = document.getElementById("generationOverlay");
    const statusText = document.getElementById("genStatus");
    
    if (!overlay) return;

    // Show Minimal Loader
    overlay.classList.add("active");
    if (statusText) statusText.innerText = "Generating Dossier...";

    try {
        const selectedProject = localStorage.getItem("selectedProjectName") || 
                              (document.getElementById('dd-project-selector')?.value) || null;
        
        const aiInsights = window.appState?.lastAIResponse || null;

        const response = await fetch(`${API_BASE_URL}/api/reports/master-dossier`, {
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

        if (!response.ok) throw new Error("Export failed.");
        
        const blob = await response.blob();
        const url = window.URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.style.display = 'none';
        a.href = url;
        a.download = `BuildIntel_Executive_Dossier.pdf`;
        document.body.appendChild(a);
        a.click();
        window.URL.revokeObjectURL(url);
        
        // Immediate Cleanup
        overlay.classList.remove("active");

    } catch (err) {
        console.error("[REPORTS] Error:", err);
        let displayError = "Export Failed. Retry.";
        
        // Try to extract more detail from the error
        if (err.message && err.message.includes("Dossier Failure")) {
            displayError = err.message;
        }

        if (statusText) {
            statusText.innerText = displayError;
            statusText.style.color = "#ef4444"; // Red for visibility
        }
        
        setTimeout(() => {
            overlay.classList.remove("active");
            if (statusText) statusText.style.color = "";
        }, 4000);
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
