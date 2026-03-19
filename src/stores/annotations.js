import { defineStore } from 'pinia'
import { ref } from 'vue'
import { supabase } from '../lib/supabase'

export const useAnnotationStore = defineStore('annotations', () => {
  const cases = ref([])
  const annotations = ref({}) // keyed by case_id
  const loading = ref(false)
  const saving = ref(false)
  const saveStatus = ref(null) // 'success' | 'error' | null

  async function loadCases() {
    loading.value = true
    const { data, error } = await supabase
      .from('cases')
      .select('*')
      .order('case_id', { ascending: true })
    if (error) throw error
    cases.value = data
    loading.value = false
  }

  async function loadAnnotations(userId) {
    const { data, error } = await supabase
      .from('annotations')
      .select('*')
      .eq('user_id', userId)
    if (error) throw error

    const map = {}
    for (const ann of data) {
      map[ann.case_id] = ann
    }
    annotations.value = map
  }

  function getDiagnoses(caseId) {
    return annotations.value[caseId]?.diagnoses ?? ['', '', '']
  }

  function setDiagnosis(caseId, index, value) {
    if (!annotations.value[caseId]) {
      annotations.value[caseId] = { diagnoses: ['', '', ''] }
    }
    const diagnoses = [...(annotations.value[caseId].diagnoses ?? ['', '', ''])]
    diagnoses[index] = value
    annotations.value[caseId] = { ...annotations.value[caseId], diagnoses }
  }

  async function saveAll(userId) {
    saving.value = true
    saveStatus.value = null

    try {
      const upserts = Object.entries(annotations.value).map(([caseId, ann]) => ({
        case_id: Number(caseId),
        user_id: userId,
        diagnoses: ann.diagnoses ?? ['', '', ''],
      }))

      if (upserts.length === 0) {
        saveStatus.value = 'success'
        return
      }

      const { error } = await supabase
        .from('annotations')
        .upsert(upserts, { onConflict: 'case_id,user_id' })

      if (error) throw error
      saveStatus.value = 'success'
    } catch (err) {
      console.error('Save failed:', err)
      saveStatus.value = 'error'
    } finally {
      saving.value = false
      setTimeout(() => { saveStatus.value = null }, 3000)
    }
  }

  return {
    cases, annotations, loading, saving, saveStatus,
    loadCases, loadAnnotations, getDiagnoses, setDiagnosis, saveAll,
  }
})
