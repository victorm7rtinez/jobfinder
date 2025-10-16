/* global document, fetch */

const output = document.getElementById("output");

const write = (message, data) => {
  const time = new Date().toLocaleTimeString();
  const payload =
    data !== undefined
      ? typeof data === "string"
        ? data
        : JSON.stringify(data, null, 2)
      : "";
  output.textContent = `[${time}] ${message}${payload ? `\n\n${payload}` : ""}`;
};

const request = async (method, path, body) => {
  const response = await fetch(`${API_BASE}/api/${path}`, {
    method,
    headers: {
      "Content-Type": "application/json"
    },
    body: body ? JSON.stringify(body) : undefined
  });

  if (!response.ok) {
    const text = await response.text();
    throw new Error(
      `Request failed (${response.status} ${response.statusText}): ${text}`
    );
  }

  const contentType = response.headers.get("content-type") ?? "";
  if (contentType.includes("application/json")) {
    return response.json();
  }

  return response.text();
};

document.getElementById("healthBtn")?.addEventListener("click", async () => {
  write("Checking API health...");
  try {
    const data = await request("GET", "/health");
    write("API Health", data);
  } catch (error) {
    write("Health check failed", error.message);
  }
});

document.getElementById("jobsBtn")?.addEventListener("click", async () => {
  write("Loading recent jobs...");
  try {
    const data = await request("GET", "/api/jobs");
    write(`Fetched ${data.count} job(s)`, data.jobs ?? data);
  } catch (error) {
    write("Failed to load jobs", error.message);
  }
});

document.getElementById("scrapeBtn")?.addEventListener("click", async () => {
  const searchTerm = document.getElementById("scrapeSearch")?.value ?? "";
  const limitValue = Number(document.getElementById("scrapeLimit")?.value ?? 20);
  const dryRun = document.getElementById("scrapeDryRun")?.checked ?? false;
  const persistOverride = document.getElementById("scrapePersist")?.checked ?? false;

  write("Triggering Upwork scraper...");
  try {
    const payload = {
      searchTerm,
      limit: Number.isFinite(limitValue) && limitValue > 0 ? limitValue : 20,
      dryRun,
      persist: dryRun ? false : persistOverride
    };

    const data = await request("POST", "/api/scrape/upwork", payload);
    write(`Scraper completed (${data.count} job(s) processed)`, data.jobs ?? data);
  } catch (error) {
    write("Scraper failed", error.message);
  }
});

document.getElementById("generateBtn")?.addEventListener("click", async () => {
  write("Generating application materials...");
  try {
    const data = await request("POST", "/api/tools/resume");
    write("Resume customization complete", data);
  } catch (error) {
    write("Material generation failed", error.message);
  }
});

document.getElementById("applyBtn")?.addEventListener("click", async () => {
  write("Running batch application workflow...");
  try {
    const data = await request("POST", "/api/tools/apply");
    write("Batch workflow finished", data);
  } catch (error) {
    write("Batch application failed", error.message);
  }
});

const API_BASE = 'http://localhost:4000'; // no trailing /api
