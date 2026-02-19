
import { createClient } from '@supabase/supabase-js';

// IMPORTANT: Replace these with your actual Supabase project URL and Anon Key
// You can get these from your Supabase Dashboard -> Project Settings -> API
const supabaseUrl = import.meta.env.VITE_SUPABASE_URL || process.env.SUPABASE_URL || 'https://YOUR_PROJECT_ID.supabase.co';
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY || process.env.SUPABASE_ANON_KEY || 'YOUR_ANON_KEY';

// Check if credentials are placeholders
export const isSupabaseConfigured = 
  supabaseUrl !== 'https://YOUR_PROJECT_ID.supabase.co' && 
  supabaseAnonKey !== 'YOUR_ANON_KEY' &&
  supabaseUrl !== '' &&
  supabaseAnonKey !== '';

export const supabase = createClient(supabaseUrl, supabaseAnonKey);
