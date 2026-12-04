import axios from 'axios'

const phabApi = axios.create({
  baseURL: import.meta.env.VITE_PHABRICATOR_API_BASE || 'https://phabricator.wikimedia.org/api',
  headers: { 'Content-Type': 'application/json' },
})

export interface PhabricatorTask {
  id: string
  phid: string
  title: string
  description: string
  status: string
  priority: string
  projects: string[]
  tags: string[]
  assignee?: string
  author?: string
  dateCreated: string
  dateModified: string
  uri: string
}

export interface PhabricatorSearchParams {
  query?: string
  statuses?: string[]
  projects?: string[]
  tags?: string[]
  limit?: number
  offset?: number
}

export const phabricatorApi = {
  async searchTasks(params: PhabricatorSearchParams = {}): Promise<{ data: PhabricatorTask[]; cursor?: string }> {
    try {
      const searchParams = {
        constraints: {
          statuses: params.statuses || ['open'],
          projects: params.projects || [],
          tags: params.tags || ['good-first-task'],
        },
        limit: params.limit || 20,
        offset: params.offset || 0,
      }

      const response = await phabApi.post('/maniphest.search', searchParams)
      const tasks = response.data.result?.data || []
      
      return {
        data: tasks.map((task: any) => ({
          id: task.id.toString(),
          phid: task.phid,
          title: task.fields.name,
          description: task.fields.description?.raw || '',
          status: task.fields.status?.value || 'open',
          priority: task.fields.priority?.value || 'normal',
          projects: task.fields.projects?.map((p: any) => p.name) || [],
          tags: task.fields.tags || [],
          assignee: task.fields.assigned?.name,
          author: task.fields.author?.name,
          dateCreated: new Date(task.fields.dateCreated * 1000).toISOString(),
          dateModified: new Date(task.fields.dateModified * 1000).toISOString(),
          uri: task.uri,
        })),
        cursor: response.data.result?.cursor?.after,
      }
    } catch (error) {
      console.error('Phabricator API error:', error)
      return { data: [] }
    }
  },

  async getTask(id: string): Promise<PhabricatorTask | null> {
    try {
      const response = await phabApi.post('/maniphest.search', {
        constraints: { ids: [parseInt(id)] },
        limit: 1,
      })
      const task = response.data.result?.data?.[0]
      if (!task) return null

      return {
        id: task.id.toString(),
        phid: task.phid,
        title: task.fields.name,
        description: task.fields.description?.raw || '',
        status: task.fields.status?.value || 'open',
        priority: task.fields.priority?.value || 'normal',
        projects: task.fields.projects?.map((p: any) => p.name) || [],
        tags: task.fields.tags || [],
        assignee: task.fields.assigned?.name,
        author: task.fields.author?.name,
        dateCreated: new Date(task.fields.dateCreated * 1000).toISOString(),
        dateModified: new Date(task.fields.dateModified * 1000).toISOString(),
        uri: task.uri,
      }
    } catch (error) {
      console.error('Phabricator API error:', error)
      return null
    }
  },

  async getProjects(): Promise<{ name: string; phid: string }[]> {
    try {
      const response = await phabApi.post('/project.search', {
        constraints: { names: ['good-first-task', 'outreachy', 'google-code-in'] },
        limit: 50,
      })
      return response.data.result?.data?.map((p: any) => ({
        name: p.fields.name,
        phid: p.phid,
      })) || []
    } catch (error) {
      console.error('Phabricator projects error:', error)
      return []
    }
  },
}

export const getDifficultyFromPriority = (priority: string): 'easy' | 'medium' | 'hard' => {
  switch (priority) {
    case 'low':
    case 'wishlist':
      return 'easy'
    case 'normal':
      return 'medium'
    case 'high':
    case 'unbreak':
      return 'hard'
    default:
      return 'medium'
  }
}

export const getEstimatedTime = (priority: string, tags: string[]): string => {
  const baseTime = priority === 'low' ? 2 : priority === 'normal' ? 4 : 8
  const hasGoodFirstTask = tags.includes('good-first-task')
  const hasOutreachy = tags.includes('outreachy')
  
  if (hasGoodFirstTask || hasOutreachy) {
    return `${Math.max(1, baseTime - 1)}-${baseTime} hours`
  }
  return `${baseTime}-${baseTime * 2} hours`
}