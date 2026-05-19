
export class DashboardConnective {
    constructor() {
        this.config = null;
        this.loadConfig();
    }

    async loadConfig() {
        const response = await fetch("/connective-config.json");
        this.config = await response.json();
    }

    async fetchSystemStatus() {
        try {
            const response = await fetch(`${this.config.network.agent_runtime}/status`);
            return await response.json();
        } catch (error) {
            console.error("Failed to fetch system status:", error);
            return { status: "offline" };
        }
    }

    async fetchWorldStats() {
        try {
            const response = await fetch(`${this.config.network.awe_engine}/stats`);
            return await response.json();
        } catch (error) {
            console.error("Failed to fetch world stats:", error);
            return { players: 0, worlds: 0 };
        }
    }
}

