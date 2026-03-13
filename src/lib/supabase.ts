import { createClient } from '@supabase/supabase-js';

const supabaseUrl = 'https://kazrdkpnakvrovwngkps.supabase.co';
const supabaseAnonKey = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImthenJka3BuYWt2cm92d25na3BzIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NzAzNDE0MzMsImV4cCI6MjA4NTkxNzQzM30.xoD80gs4UfJoucuvJTVWOYg1XYGxvI7r1_jC6ZJzvPE';

if (!supabaseUrl || !supabaseAnonKey) {
  throw new Error('Faltan las credenciales de Supabase');
}

// Usamos globalThis para asegurar compatibilidad total en el entorno de JS
const globalAny: any = globalThis;

// SINGLETON DEFINITIVO CON STORAGE KEY PERSONALIZADA
if (!globalAny._supabaseInstance) {
  globalAny._supabaseInstance = createClient(supabaseUrl, supabaseAnonKey, {
    auth: {
      persistSession: true,
      autoRefreshToken: true,
      detectSessionInUrl: true,
      // TRUCO MAESTRO: Usamos una key única para Radix.
      // Esto evita que choque con otras instancias genéricas en el navegador.
      storageKey: 'radix-platform-auth-v1', 
      storage: typeof window !== 'undefined' ? window.localStorage : undefined,
    },
    db: {
      schema: 'public'
    },
    realtime: {
      params: {
        eventsPerSecond: 10,
      },
    },
  });
}

export const supabase = globalAny._supabaseInstance;