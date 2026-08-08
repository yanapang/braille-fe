<script setup lang="ts">
import { computed, onMounted, ref } from "vue";
import { exportRecordAsImage } from "./services/export";
import { LocalRecordRepository } from "./services/storage";
import {
  ApiTranslatorService,
  LocalPrototypeTranslator,
  createEmptyConversion,
} from "./services/translator";
import type { BrailleConversion, MatchStatus, RecordDraft, SavedRecord } from "./types";

const NEW_COLLECTION_OPTION = "__new_collection__";
const repository = new LocalRecordRepository();
const translatorApiUrl = import.meta.env.VITE_TRANSLATOR_API_URL || "/api";
const translator = import.meta.env.VITE_USE_LOCAL_TRANSLATOR === "true"
  ? new LocalPrototypeTranslator()
  : new ApiTranslatorService(translatorApiUrl);

const inputText = ref("");
const collection = ref("");
const selectedCollectionOption = ref("");
const filterCollection = ref("all");
const matchStatus = ref<MatchStatus>("unset");
const photoDataUrl = ref<string | null>(null);
const photoName = ref<string | null>(null);
const records = ref<SavedRecord[]>([]);
const selectedRecord = ref<SavedRecord | null>(null);
const isSaving = ref(false);
const isExportingSaved = ref(false);
const isTranslating = ref(false);
const statusMessage = ref("Type text, then click Convert to fetch the Grade 2 result.");
const errorMessage = ref("");
const conversion = ref<BrailleConversion>(createEmptyConversion());
const convertedText = ref("");
let translationRequestId = 0;

const savedCollectionOptions = computed(() => {
  const names = new Set<string>();
  records.value.forEach((record) => names.add(record.collection ?? "Uncategorized"));
  names.delete("Uncategorized");
  return Array.from(names).sort((left, right) => left.localeCompare(right));
});

const collectionOptions = computed(() => {
  return ["all", "Uncategorized", ...savedCollectionOptions.value];
});

const filteredRecords = computed(() => {
  if (filterCollection.value === "all") {
    return records.value;
  }

  return records.value.filter(
    (record) => (record.collection ?? "Uncategorized") === filterCollection.value,
  );
});

const hasInputText = computed(() => Boolean(inputText.value.trim()));
const hasConvertedCurrentText = computed(
  () => Boolean(conversion.value.grade2Braille) && convertedText.value === inputText.value.trim(),
);
const isConvertDisabled = computed(() => !hasInputText.value || isTranslating.value);

function buildDraft(): RecordDraft {
  return {
    text: inputText.value.trim(),
    grade1Braille: conversion.value.grade1Braille,
    grade2Braille: conversion.value.grade2Braille,
    photoDataUrl: photoDataUrl.value,
    photoName: photoName.value,
    matchStatus: matchStatus.value,
    collection: collection.value.trim() || null,
    translationStandard: conversion.value.translationStandard,
    translatorVersion: conversion.value.translatorVersion,
    translationMode: conversion.value.translationMode,
  };
}

async function loadRecords() {
  records.value = await repository.listRecords();
}

function clearPhoto() {
  photoDataUrl.value = null;
  photoName.value = null;
}

function syncCollectionSelection(collectionName: string | null) {
  const normalized = collectionName?.trim() ?? "";
  if (!normalized) {
    selectedCollectionOption.value = "";
    return;
  }

  selectedCollectionOption.value = savedCollectionOptions.value.includes(normalized)
    ? normalized
    : NEW_COLLECTION_OPTION;
}

function handleCollectionSelectionChange() {
  if (selectedCollectionOption.value === NEW_COLLECTION_OPTION) {
    if (savedCollectionOptions.value.includes(collection.value.trim())) {
      collection.value = "";
    }
    return;
  }

  collection.value = selectedCollectionOption.value;
}

async function handlePhotoChange(event: Event) {
  const target = event.target as HTMLInputElement;
  const file = target.files?.[0];
  if (!file) {
    return;
  }

  photoName.value = file.name;
  photoDataUrl.value = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result as string);
    reader.onerror = () => reject(new Error("Could not read the selected image."));
    reader.readAsDataURL(file);
  });
}

async function translateInput(text: string) {
  const normalized = text.trim();
  const requestId = ++translationRequestId;

  if (!normalized) {
    conversion.value = createEmptyConversion();
    convertedText.value = "";
    errorMessage.value = "";
    isTranslating.value = false;
    statusMessage.value = "Type text, then click Convert to fetch the Grade 2 result.";
    return;
  }

  isTranslating.value = true;
  errorMessage.value = "";

  try {
    const translated = await translator.translateText(text);
    if (requestId !== translationRequestId) {
      return;
    }

    conversion.value = translated;
    convertedText.value = normalized;
    statusMessage.value = "Grade 2 result loaded from the translation API.";
  } catch (error) {
    if (requestId !== translationRequestId) {
      return;
    }

    conversion.value = createEmptyConversion();
    convertedText.value = "";
    errorMessage.value =
      error instanceof Error ? error.message : "Could not fetch the official Grade 2 translation.";
  } finally {
    if (requestId === translationRequestId) {
      isTranslating.value = false;
    }
  }
}

function handleInputChange() {
  translationRequestId += 1;
  conversion.value = createEmptyConversion();
  convertedText.value = "";
  errorMessage.value = "";
  statusMessage.value = hasInputText.value
    ? "Click Convert to fetch the Grade 2 result."
    : "Type text, then click Convert to fetch the Grade 2 result.";
}

async function convertCurrentText() {
  await translateInput(inputText.value);
}

async function saveRecord() {
  const text = inputText.value.trim();
  if (!text) {
    errorMessage.value = "Enter text before saving.";
    return;
  }

  if (!hasConvertedCurrentText.value || errorMessage.value) {
    errorMessage.value = "Click Convert before saving this record.";
    return;
  }

  isSaving.value = true;
  errorMessage.value = "";

  try {
    await repository.saveRecord(buildDraft());
    await loadRecords();
    syncCollectionSelection(collection.value);
    statusMessage.value = "Saved locally on this device with official translator metadata.";
  } catch (error) {
    errorMessage.value = error instanceof Error ? error.message : "Could not save this record.";
  } finally {
    isSaving.value = false;
  }
}

async function exportCurrentRecord() {
  const text = inputText.value.trim();
  if (!text) {
    errorMessage.value = "Enter text before exporting.";
    return;
  }

  if (!hasConvertedCurrentText.value || errorMessage.value) {
    errorMessage.value = "Click Convert before exporting this record.";
    return;
  }

  errorMessage.value = "";

  try {
    await exportRecordAsImage(buildDraft());
    statusMessage.value = "Exported as an image.";
  } catch (error) {
    errorMessage.value = error instanceof Error ? error.message : "Could not export this record.";
  }
}

function openSavedRecord(record: SavedRecord) {
  selectedRecord.value = record;
}

function closeSavedRecord() {
  selectedRecord.value = null;
}

function loadSavedRecordIntoEditor(record: SavedRecord) {
  inputText.value = record.text;
  collection.value = record.collection ?? "";
  syncCollectionSelection(record.collection);
  matchStatus.value = record.matchStatus;
  photoDataUrl.value = record.photoDataUrl;
  photoName.value = record.photoName;
  conversion.value = {
    grade1Braille: record.grade1Braille,
    grade2Braille: record.grade2Braille,
    notes: [],
    translationStandard: record.translationStandard,
    translatorVersion: record.translatorVersion,
    translationMode: record.translationMode,
  };
  convertedText.value = record.text.trim();
  errorMessage.value = "";
  statusMessage.value = "Loaded the saved record into the editor.";
  closeSavedRecord();
}

async function exportSavedRecord(record: SavedRecord) {
  isExportingSaved.value = true;
  errorMessage.value = "";

  try {
    await exportRecordAsImage(record);
    statusMessage.value = "Exported the saved record as an image.";
  } catch (error) {
    errorMessage.value = error instanceof Error ? error.message : "Could not export this saved record.";
  } finally {
    isExportingSaved.value = false;
  }
}

async function deleteRecord(id: string) {
  await repository.deleteRecord(id);
  if (selectedRecord.value?.id === id) {
    closeSavedRecord();
  }
  await loadRecords();
  statusMessage.value = "Deleted the saved record.";
}

onMounted(() => {
  void loadRecords();
});
</script>

<template>
  <main class="app-shell">
    <section class="hero-panel">
      <div class="hero-copy">
        <p class="eyebrow">UEB 2024 Standard</p>
        <h1>Braille Code Converter</h1>
        <p class="hero-text">
          Convert text into standards-based Grade 2 braille, keep Grade 1 as a reference, then save or export the inspection result.
        </p>
      </div>
    </section>

    <section class="workspace">
      <article class="editor-panel">
        <label class="field">
          <span>Source text</span>
          <textarea
            v-model="inputText"
            rows="4"
            placeholder="Type the text you want to convert into official UEB 2024 Grade 2 braille."
            @input="handleInputChange"
          />
        </label>

        <div class="convert-row">
          <button
            type="button"
            class="action convert-action"
            :disabled="isConvertDisabled"
            @click="convertCurrentText"
          >
            {{ isTranslating ? "Converting..." : "Convert" }}
          </button>
          <p class="inline-status">
            {{ hasConvertedCurrentText ? "Ready to save or export." : "No record is saved until Save Locally is clicked." }}
          </p>
        </div>

        <div class="result-grid">
          <section class="result-card primary">
            <header>
              <span class="badge">Primary</span>
              <h2>Grade 2 Braille</h2>
            </header>
            <p class="meta-line">
              {{ isTranslating ? "Translating..." : (conversion.translationStandard || "UEB 2024") }}
              <span v-if="conversion.translatorVersion">· {{ conversion.translatorVersion }}</span>
            </p>
            <p class="braille">{{ conversion.grade2Braille || "⠤" }}</p>
          </section>

          <section class="result-card">
            <header>
              <span class="badge muted">Reference</span>
              <h2>Grade 1 Reference</h2>
            </header>
            <p class="braille secondary">{{ conversion.grade1Braille || "⠤" }}</p>
          </section>
        </div>

        <div v-if="conversion.notes.length" class="notes-box">
          <h3>Grade 2 notes</h3>
          <ul>
            <li v-for="note in conversion.notes" :key="note">{{ note }}</li>
          </ul>
        </div>

        <div class="detail-grid">
          <label class="field">
            <span>Collection</span>
            <select v-model="selectedCollectionOption" @change="handleCollectionSelectionChange">
              <option value="">Uncategorized</option>
              <option v-for="option in savedCollectionOptions" :key="option" :value="option">
                {{ option }}
              </option>
              <option :value="NEW_COLLECTION_OPTION">New collection...</option>
            </select>
          </label>

          <label v-if="selectedCollectionOption === NEW_COLLECTION_OPTION" class="field">
            <span>New collection name</span>
            <input v-model="collection" type="text" placeholder="Enter a new collection name" />
          </label>

          <fieldset class="match-group">
            <legend>Inspection result</legend>
            <button
              type="button"
              class="toggle"
              :class="{ selected: matchStatus === 'match' }"
              @click="matchStatus = 'match'"
            >
              Match
            </button>
            <button
              type="button"
              class="toggle"
              :class="{ selected: matchStatus === 'not_match' }"
              @click="matchStatus = 'not_match'"
            >
              Not Match
            </button>
            <button
              type="button"
              class="toggle"
              :class="{ selected: matchStatus === 'unset' }"
              @click="matchStatus = 'unset'"
            >
              Clear
            </button>
          </fieldset>
        </div>

        <div class="photo-block">
          <label class="field">
            <span>Attach photo</span>
            <input accept="image/*" capture="environment" type="file" @change="handlePhotoChange" />
          </label>

          <div v-if="photoDataUrl" class="photo-preview">
            <img :src="photoDataUrl" alt="Selected inspection photo" />
            <div class="photo-meta">
              <strong>{{ photoName }}</strong>
              <button type="button" class="text-button" @click="clearPhoto">Clear photo</button>
            </div>
          </div>
        </div>

        <div class="action-row">
          <button type="button" class="action primary-action" :disabled="isSaving || isTranslating || !hasConvertedCurrentText" @click="saveRecord">
            {{ isSaving ? "Saving..." : "Save Locally" }}
          </button>
          <button type="button" class="action secondary-action" :disabled="isTranslating || !hasConvertedCurrentText" @click="exportCurrentRecord">
            Export Image
          </button>
        </div>

        <p class="status">{{ statusMessage }}</p>
        <p v-if="errorMessage" class="error">{{ errorMessage }}</p>
      </article>

      <article class="history-panel">
        <div class="history-header">
          <div>
            <p class="eyebrow">Saved on this device</p>
            <h2>History</h2>
          </div>
          <label class="field compact">
            <span>Collection</span>
            <select v-model="filterCollection">
              <option v-for="option in collectionOptions" :key="option" :value="option">
                {{ option === "all" ? "All collections" : option }}
              </option>
            </select>
          </label>
        </div>

        <div v-if="filteredRecords.length" class="record-list">
          <article
            v-for="record in filteredRecords"
            :key="record.id"
            class="saved-card"
            role="button"
            tabindex="0"
            @click="openSavedRecord(record)"
            @keydown.enter="openSavedRecord(record)"
          >
            <div class="saved-card-top">
              <div>
                <p class="saved-text">{{ record.text }}</p>
                <p class="saved-meta">
                  {{ record.collection ?? "Uncategorized" }} · {{ new Date(record.createdAt).toLocaleString() }}
                </p>
                <p class="saved-meta">
                  {{ record.translationStandard }}<span v-if="record.translatorVersion"> · {{ record.translatorVersion }}</span>
                </p>
              </div>
              <span class="status-pill" :class="record.matchStatus">{{ record.matchStatus.replace("_", " ") }}</span>
            </div>
            <p class="saved-label">Grade 2 Braille</p>
            <p class="saved-braille">{{ record.grade2Braille }}</p>
            <p class="saved-label">Grade 1 Reference</p>
            <p class="saved-braille subtle">{{ record.grade1Braille }}</p>
            <img v-if="record.photoDataUrl" class="saved-image" :src="record.photoDataUrl" alt="Saved inspection photo" />
            <div class="saved-actions">
              <button type="button" class="text-button" @click.stop="openSavedRecord(record)">Open</button>
              <button type="button" class="text-button danger" @click.stop="deleteRecord(record.id)">Delete</button>
            </div>
          </article>
        </div>
        <p v-else class="empty-state">Nothing saved yet. Type text, review the Grade 2 result, and save only when you want to keep it.</p>
      </article>
    </section>

    <div v-if="selectedRecord" class="modal-backdrop" @click.self="closeSavedRecord">
      <section class="record-modal" role="dialog" aria-modal="true" aria-labelledby="saved-record-title">
        <header class="modal-header">
          <div>
            <p class="eyebrow">{{ selectedRecord.collection ?? "Uncategorized" }}</p>
            <h2 id="saved-record-title">Saved Conversion</h2>
            <p class="saved-meta">{{ new Date(selectedRecord.createdAt).toLocaleString() }}</p>
          </div>
          <button type="button" class="icon-button" aria-label="Close saved record" @click="closeSavedRecord">×</button>
        </header>

        <div class="modal-body">
          <section class="modal-section">
            <p class="saved-label">Source Text</p>
            <p class="modal-source">{{ selectedRecord.text }}</p>
          </section>

          <section class="modal-section primary">
            <div class="modal-section-header">
              <p class="saved-label">Grade 2 Braille</p>
              <span class="status-pill" :class="selectedRecord.matchStatus">
                {{ selectedRecord.matchStatus.replace("_", " ") }}
              </span>
            </div>
            <p class="braille">{{ selectedRecord.grade2Braille }}</p>
          </section>

          <section class="modal-section">
            <p class="saved-label">Grade 1 Reference</p>
            <p class="braille secondary">{{ selectedRecord.grade1Braille }}</p>
          </section>

          <section class="modal-section">
            <p class="saved-label">Translator</p>
            <p class="saved-meta">
              {{ selectedRecord.translationStandard }}
              <span v-if="selectedRecord.translatorVersion">· {{ selectedRecord.translatorVersion }}</span>
            </p>
          </section>

          <img
            v-if="selectedRecord.photoDataUrl"
            class="modal-image"
            :src="selectedRecord.photoDataUrl"
            alt="Saved inspection photo"
          />
        </div>

        <footer class="modal-actions">
          <button type="button" class="action secondary-action" @click="loadSavedRecordIntoEditor(selectedRecord)">
            Load in Editor
          </button>
          <button
            type="button"
            class="action primary-action"
            :disabled="isExportingSaved"
            @click="exportSavedRecord(selectedRecord)"
          >
            {{ isExportingSaved ? "Exporting..." : "Export Image" }}
          </button>
        </footer>
      </section>
    </div>
  </main>
</template>
