<script setup lang="ts">
import { computed, onMounted, ref, watch } from "vue";
import { exportRecordAsImage } from "./services/export";
import { LocalRecordRepository } from "./services/storage";
import { ApiTranslatorService, createEmptyConversion } from "./services/translator";
import type { BrailleConversion, MatchStatus, RecordDraft, SavedRecord } from "./types";

const repository = new LocalRecordRepository();
const translator = new ApiTranslatorService(import.meta.env.VITE_TRANSLATOR_API_URL ?? "/api");

const inputText = ref("");
const collection = ref("");
const filterCollection = ref("all");
const matchStatus = ref<MatchStatus>("unset");
const photoDataUrl = ref<string | null>(null);
const photoName = ref<string | null>(null);
const records = ref<SavedRecord[]>([]);
const isSaving = ref(false);
const isTranslating = ref(false);
const statusMessage = ref("Type text to generate an official UEB 2024 Grade 2 result.");
const errorMessage = ref("");
const conversion = ref<BrailleConversion>(createEmptyConversion());
let translationRequestId = 0;

const collectionOptions = computed(() => {
  const names = new Set<string>();
  records.value.forEach((record) => names.add(record.collection ?? "Uncategorized"));
  if (collection.value.trim()) {
    names.add(collection.value.trim());
  }
  return ["all", ...Array.from(names).sort((left, right) => left.localeCompare(right))];
});

const filteredRecords = computed(() => {
  if (filterCollection.value === "all") {
    return records.value;
  }

  return records.value.filter(
    (record) => (record.collection ?? "Uncategorized") === filterCollection.value,
  );
});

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
    errorMessage.value = "";
    isTranslating.value = false;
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
  } catch (error) {
    if (requestId !== translationRequestId) {
      return;
    }

    conversion.value = createEmptyConversion();
    errorMessage.value =
      error instanceof Error ? error.message : "Could not fetch the official Grade 2 translation.";
  } finally {
    if (requestId === translationRequestId) {
      isTranslating.value = false;
    }
  }
}

async function saveRecord() {
  const text = inputText.value.trim();
  if (!text) {
    errorMessage.value = "Enter text before saving.";
    return;
  }

  if (!conversion.value.grade2Braille || errorMessage.value) {
    errorMessage.value = "Resolve translation before saving.";
    return;
  }

  isSaving.value = true;
  errorMessage.value = "";

  try {
    await repository.saveRecord(buildDraft());
    await loadRecords();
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

  if (!conversion.value.grade2Braille || errorMessage.value) {
    errorMessage.value = "Resolve translation before exporting.";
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

async function deleteRecord(id: string) {
  await repository.deleteRecord(id);
  await loadRecords();
  statusMessage.value = "Deleted the saved record.";
}

onMounted(() => {
  void loadRecords();
});

watch(
  inputText,
  (value) => {
    void translateInput(value);
  },
  { immediate: true },
);
</script>

<template>
  <main class="app-shell">
    <section class="hero-panel">
      <div class="hero-copy">
        <p class="eyebrow">Braille Inspection Workspace</p>
        <h1>Grade 2 first. Grade 1 underneath for reference.</h1>
        <p class="hero-text">
          Type text, fetch the official UEB 2024 Grade 2 result, optionally attach a photo, then save locally or export a report image.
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
          />
        </label>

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
            <input v-model="collection" type="text" placeholder="Optional collection name" />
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
          <button type="button" class="action primary-action" :disabled="isSaving || isTranslating" @click="saveRecord">
            {{ isSaving ? "Saving..." : "Save Locally" }}
          </button>
          <button type="button" class="action secondary-action" :disabled="isTranslating" @click="exportCurrentRecord">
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
          <article v-for="record in filteredRecords" :key="record.id" class="saved-card">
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
              <button type="button" class="text-button danger" @click="deleteRecord(record.id)">Delete</button>
            </div>
          </article>
        </div>
        <p v-else class="empty-state">Nothing saved yet. Type text, review the Grade 2 result, and save only when you want to keep it.</p>
      </article>
    </section>
  </main>
</template>
