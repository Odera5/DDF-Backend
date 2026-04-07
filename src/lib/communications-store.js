import { mkdir, readFile, writeFile } from "fs/promises";
import path from "path";

const DATA_DIR = path.resolve(process.cwd(), "data");
const COMMUNICATION_LOG_PATH = path.join(DATA_DIR, "communications.json");

export async function readCommunicationLog() {
  try {
    const raw = await readFile(COMMUNICATION_LOG_PATH, "utf-8");
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch (error) {
    if (error.code === "ENOENT") return [];
    throw error;
  }
}

export async function writeCommunicationLog(entries) {
  await mkdir(DATA_DIR, { recursive: true });
  await writeFile(COMMUNICATION_LOG_PATH, JSON.stringify(entries, null, 2), "utf-8");
}

export async function appendCommunicationLog(entry) {
  const entries = await readCommunicationLog();
  const nextEntries = [entry, ...entries].slice(0, 500);
  await writeCommunicationLog(nextEntries);
  return entry;
}

export async function updateCommunicationLog(id, updater) {
  const entries = await readCommunicationLog();
  const nextEntries = entries.map((entry) => (entry.id === id ? updater(entry) : entry));
  await writeCommunicationLog(nextEntries);
  return nextEntries.find((entry) => entry.id === id) ?? null;
}
