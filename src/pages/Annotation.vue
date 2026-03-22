<template>
  <div class="h-screen flex flex-col bg-gray-100">

    <!-- Navigation Bar -->
    <header class="bg-white border-b border-gray-200 px-6 py-3 flex items-center justify-between shrink-0">
      <h1 class="text-lg font-semibold text-gray-800">Clinical Note Annotator</h1>

      <div class="flex items-center gap-3">
        <!-- Save status feedback -->
        <span v-if="store.saveStatus === 'success'" class="text-sm text-green-600 font-medium">
          ✓ Saved
        </span>
        <span v-if="store.saveStatus === 'error'" class="text-sm text-red-600 font-medium">
          ✗ Save failed
        </span>

        <button
          @click="handleSave"
          :disabled="store.saving"
          class="bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white text-sm font-medium px-4 py-1.5 rounded-lg transition-colors"
        >
          {{ store.saving ? 'Saving…' : 'Save' }}
        </button>

        <button
          @click="handleLogout"
          class="text-sm text-gray-600 hover:text-gray-900 px-3 py-1.5 rounded-lg border border-gray-300 hover:border-gray-400 transition-colors"
        >
          Logout
        </button>
      </div>
    </header>

    <!-- Three-column layout -->
    <div class="flex flex-1 overflow-hidden">

      <!-- Column 1: Case list -->
      <aside class="w-64 shrink-0 bg-white border-r border-gray-200 overflow-y-auto">
        <div class="px-3 py-3 border-b border-gray-100">
          <p class="text-xs font-semibold text-gray-500 uppercase tracking-wide">Cases</p>
        </div>
        <div v-if="store.loading" class="p-4 text-sm text-gray-500">Loading…</div>
        <ul v-else>
          <li
            v-for="c in store.cases"
            :key="c.id"
            @click="selectedCase = c"
            :class="[
              'px-3 py-2.5 cursor-pointer border-b border-gray-100 hover:bg-gray-50 transition-colors',
              selectedCase?.id === c.id ? 'bg-blue-50 border-l-2 border-l-blue-500' : '',
            ]"
          >
            <div class="flex items-center gap-2">
              <!-- dot indicator: annotated vs not -->
              <span
                :class="[
                  'w-2 h-2 rounded-full shrink-0',
                  hasAnnotation(c.case_id) ? 'bg-green-400' : 'bg-gray-200',
                ]"
              />
              <span class="text-sm text-gray-800 line-clamp-2 leading-snug">
                {{ c.case_title }}
              </span>
            </div>
          </li>
        </ul>
      </aside>

      <!-- Column 2: Case content -->
      <section class="flex-1 overflow-y-auto p-6">
        <div v-if="!selectedCase" class="text-gray-400 text-sm mt-10 text-center">
          Select a case from the list to begin.
        </div>
        <template v-else>
          <h2 class="text-xl font-semibold text-gray-900 mb-1">
            {{ selectedCase.case_title }}
          </h2>
          <a
            :href="selectedCase.case_doi"
            target="_blank"
            rel="noopener noreferrer"
            class="text-sm text-blue-600 hover:underline break-all"
          >
            {{ selectedCase.case_doi }}
          </a>
          <div class="mt-4 text-sm text-gray-700 leading-relaxed whitespace-pre-wrap">
            {{ selectedCase.case_text }}
          </div>
        </template>
      </section>

      <!-- Column 3: Annotation inputs -->
      <aside class="w-80 shrink-0 bg-white border-l border-gray-200 p-5 overflow-y-auto">
        <div v-if="!selectedCase" class="text-gray-400 text-sm mt-10 text-center">
          No case selected.
        </div>
        <template v-else>
          <h3 class="text-sm font-semibold text-gray-800 mb-1">Must-Not-Miss Diagnoses</h3>
          <p class="text-xs text-gray-500 mb-4">
            Enter up to 3 diagnoses that must not be missed for this case.
          </p>

          <div class="space-y-3">
            <div v-for="i in 3" :key="i">
              <label class="block text-xs font-medium text-gray-600 mb-1">
                Diagnosis {{ i }}
              </label>
              <input
                :value="getDiagnosis(selectedCase.case_id, i - 1)"
                @input="setDiagnosis(selectedCase.case_id, i - 1, $event.target.value)"
                type="text"
                :placeholder="`Must-not-miss diagnosis ${i}`"
                class="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>
          </div>
        </template>
      </aside>

    </div>
  </div>
</template>

<script setup>
import { ref, onMounted } from 'vue'
import { useRouter } from 'vue-router'
import { useAuthStore } from '../stores/auth'
import { useAnnotationStore } from '../stores/annotations'

const authStore = useAuthStore()
const store = useAnnotationStore()
const router = useRouter()

const selectedCase = ref(null)

onMounted(async () => {
  await store.loadCases()
  await store.loadAnnotations(authStore.user.id)
  if (store.cases.length > 0) {
    selectedCase.value = store.cases[0]
  }
})

function getDiagnosis(caseId, index) {
  return store.getDiagnoses(caseId)[index] ?? ''
}

function setDiagnosis(caseId, index, value) {
  store.setDiagnosis(caseId, index, value)
}

function hasAnnotation(caseId) {
  const diagnoses = store.getDiagnoses(caseId)
  return diagnoses.every(d => d.trim() !== '')
}

async function handleSave() {
  await store.saveAll(authStore.user.id)
}

async function handleLogout() {
  await authStore.signOut()
  router.push('/login')
}
</script>
