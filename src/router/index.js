import { createRouter, createWebHashHistory } from 'vue-router'
import { supabase } from '../lib/supabase'
import Login from '../pages/Login.vue'
import Annotation from '../pages/Annotation.vue'

const routes = [
  { path: '/login', component: Login },
  {
    path: '/',
    component: Annotation,
    meta: { requiresAuth: true },
  },
]

const router = createRouter({
  history: createWebHashHistory(),
  routes,
})

router.beforeEach(async (to) => {
  if (!to.meta.requiresAuth) return true

  const { data: { session } } = await supabase.auth.getSession()
  if (!session) return '/login'
  return true
})

export default router
