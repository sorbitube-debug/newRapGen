
import { CloudProject, UserComment, RapStyle, Collaborator } from '../types';
import { supabase, isSupabaseConfigured } from './supabase';

class CloudStorageService {
  private static instance: CloudStorageService;

  private constructor() {}

  public static getInstance(): CloudStorageService {
    if (!CloudStorageService.instance) {
      CloudStorageService.instance = new CloudStorageService();
    }
    return CloudStorageService.instance;
  }

  public async getProjects(userId: string): Promise<CloudProject[]> {
    if (!isSupabaseConfigured) return [];
    
    const { data, error } = await supabase
      .from('projects')
      .select(`
        *,
        project_comments (*)
      `)
      .eq('user_id', userId)
      .order('last_modified', { ascending: false });

    if (error) {
      console.error('Error fetching projects:', error);
      return [];
    }

    return data.map((p: any) => ({
      id: p.id,
      userId: p.user_id,
      title: p.title,
      content: p.content,
      style: p.style as RapStyle,
      aiAnalysis: p.ai_analysis,
      suggestedBpm: p.suggested_bpm,
      imageUrl: p.image_url,
      vocalGuide: p.vocal_guide,
      structureRules: p.structure_rules,
      lastModified: new Date(p.last_modified).getTime(),
      comments: p.project_comments.map((c: any) => ({
        id: c.id,
        author: c.author,
        text: c.text,
        timestamp: parseInt(c.timestamp)
      }))
    }));
  }

  public async getProject(id: string): Promise<CloudProject | undefined> {
    if (!isSupabaseConfigured) return undefined;

    const { data, error } = await supabase
      .from('projects')
      .select(`
        *,
        project_comments (*)
      `)
      .eq('id', id)
      .single();

    if (error || !data) return undefined;

    return {
      id: data.id,
      userId: data.user_id,
      title: data.title,
      content: data.content,
      style: data.style as RapStyle,
      aiAnalysis: data.ai_analysis,
      suggestedBpm: data.suggested_bpm,
      imageUrl: data.image_url,
      vocalGuide: data.vocal_guide,
      structureRules: data.structure_rules,
      lastModified: new Date(data.last_modified).getTime(),
      comments: data.project_comments.map((c: any) => ({
        id: c.id,
        author: c.author,
        text: c.text,
        timestamp: parseInt(c.timestamp)
      }))
    };
  }

  public async saveProject(project: CloudProject): Promise<void> {
    if (!isSupabaseConfigured) return;

    // Check if project exists to decide insert or update
    // Actually upsert is better
    const { error } = await supabase
      .from('projects')
      .upsert({
        id: project.id,
        user_id: project.userId,
        title: project.title,
        content: project.content,
        style: project.style,
        ai_analysis: project.aiAnalysis,
        suggested_bpm: project.suggestedBpm,
        image_url: project.imageUrl,
        vocal_guide: project.vocalGuide,
        structure_rules: project.structureRules,
        last_modified: new Date().toISOString()
      });

    if (error) console.error('Error saving project:', error);
  }

  public async deleteProject(id: string): Promise<void> {
    if (!isSupabaseConfigured) return;

    const { error } = await supabase
      .from('projects')
      .delete()
      .eq('id', id);

    if (error) console.error('Error deleting project:', error);
  }

  public async addComment(projectId: string, comment: Omit<UserComment, 'id' | 'timestamp'>): Promise<UserComment | null> {
    if (!isSupabaseConfigured) return null;

    const timestamp = Date.now();
    const { data, error } = await supabase
      .from('project_comments')
      .insert({
        project_id: projectId,
        author: comment.author,
        text: comment.text,
        timestamp: timestamp
      })
      .select()
      .single();

    if (error || !data) {
      console.error('Error adding comment:', error);
      return null;
    }

    return {
      id: data.id,
      author: data.author,
      text: data.text,
      timestamp: parseInt(data.timestamp)
    };
  }

  public getSimulatedCollaborators(): Collaborator[] {
    return [
      { id: 'u1', name: 'Alireza_Pro', color: '#ef4444', isOnline: true },
      { id: 'u2', name: 'Yas_Fan', color: '#3b82f6', isOnline: true },
      { id: 'u3', name: 'BeatMaker_TX', color: '#10b981', isOnline: false }
    ];
  }
}

export const cloudStorage = CloudStorageService.getInstance();
