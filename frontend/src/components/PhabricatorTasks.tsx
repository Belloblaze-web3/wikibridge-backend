import React, { useState, useEffect, useCallback } from 'react'
import {
  phabricatorApi,
  type PhabricatorTask,
  getDifficultyFromPriority,
  getEstimatedTime,
} from '../api/phabricator'
import {
  Card,
  CardContent,
  CardFooter,
  Badge,
  Button,
  Input,
  Select,
  Alert,
} from './'

type Difficulty = 'easy' | 'medium' | 'hard' | 'all'
type SortBy = 'priority' | 'created' | 'updated'

const difficultyLabels: Record<Difficulty, string> = {
  all: 'All Levels',
  easy: 'Easy (1-3 hrs)',
  medium: 'Medium (3-6 hrs)',
  hard: 'Hard (6+ hrs)',
}

const sortLabels: Record<SortBy, string> = {
  priority: 'Priority',
  created: 'Newest First',
  updated: 'Recently Updated',
}

const priorityColors: Record<string, 'default' | 'outline' | 'article' | 'translation' | 'wikidata' | 'quality'> = {
  unbreak: 'quality',
  high: 'article',
  normal: 'default',
  low: 'translation',
  wishlist: 'outline',
}

const difficultyColors: Record<Difficulty, 'default' | 'outline' | 'article' | 'translation' | 'wikidata' | 'quality'> = {
  all: 'outline',
  easy: 'translation',
  medium: 'default',
  hard: 'quality',
}

export const PhabricatorTasks: React.FC = () => {
  const [tasks, setTasks] = useState<PhabricatorTask[]>([])
  const [filteredTasks, setFilteredTasks] = useState<PhabricatorTask[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [searchQuery, setSearchQuery] = useState('')
  const [difficultyFilter, setDifficultyFilter] = useState<Difficulty>('all')
  const [sortBy, setSortBy] = useState<SortBy>('created')
  const [page, setPage] = useState(1)
  const [hasMore, setHasMore] = useState(true)
  const tasksPerPage = 12

  const fetchTasks = useCallback(async (pageNum = 1) => {
    try {
      setLoading(true)
      const { data } = await phabricatorApi.searchTasks({
        limit: tasksPerPage,
        offset: (pageNum - 1) * tasksPerPage,
      })
      if (pageNum === 1) {
        setTasks(data)
        setFilteredTasks(data)
      } else {
        setTasks(prev => [...prev, ...data])
        setFilteredTasks(prev => [...prev, ...data])
      }
      setHasMore(data.length === tasksPerPage)
      setError(null)
    } catch (err) {
      setError('Failed to load tasks. Please try again later.')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    fetchTasks(1)
  }, [fetchTasks])

  const handleLoadMore = () => {
    fetchTasks(page + 1)
    setPage(p => p + 1)
  }

  useEffect(() => {
    let result = [...tasks]

    if (searchQuery) {
      const query = searchQuery.toLowerCase()
      result = result.filter(
        t =>
          t.title.toLowerCase().includes(query) ||
          t.description.toLowerCase().includes(query) ||
          t.projects.some(p => p.toLowerCase().includes(query)) ||
          t.tags.some(tag => tag.toLowerCase().includes(query))
      )
    }

    if (difficultyFilter !== 'all') {
      result = result.filter(t => getDifficultyFromPriority(t.priority) === difficultyFilter)
    }

    result.sort((a, b) => {
      switch (sortBy) {
        case 'priority': {
          const priorityOrder = { unbreak: 5, high: 4, normal: 3, low: 2, wishlist: 1 }
          return (priorityOrder[b.priority as keyof typeof priorityOrder] || 0) -
            (priorityOrder[a.priority as keyof typeof priorityOrder] || 0)
        }
        case 'created':
          return new Date(b.dateCreated).getTime() - new Date(a.dateCreated).getTime()
        case 'updated':
          return new Date(b.dateModified).getTime() - new Date(a.dateModified).getTime()
        default:
          return 0
      }
    })

    setFilteredTasks(result)
    setPage(1)
  }, [tasks, searchQuery, difficultyFilter, sortBy])

  const clearFilters = () => {
    setSearchQuery('')
    setDifficultyFilter('all')
    setSortBy('created')
  }

  const hasActiveFilters = searchQuery || difficultyFilter !== 'all' || sortBy !== 'created'

  return (
    <div className="space-y-6 animate-in animate-slide-in">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Phabricator Tasks</h1>
          <p className="text-muted-foreground mt-1">
            Discover good first tasks from Wikimedia Phabricator
          </p>
        </div>
        {hasActiveFilters && (
          <Button variant="ghost" size="sm" onClick={clearFilters}>
            <svg className="h-4 w-4 mr-1" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <line x1="18" y1="6" x2="6" y2="18" />
              <line x1="6" y1="6" x2="18" y2="18" />
            </svg>
            Clear filters
          </Button>
        )}
      </div>

      {error && <Alert variant="destructive" title="Error">{error}</Alert>}

      <Card>
        <CardContent className="p-4 pb-0">
          <div className="grid gap-4 sm:grid-cols-3">
            <div className="relative">
              <svg className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <circle cx="11" cy="11" r="8" />
                <line x1="21" y1="21" x2="16.65" y2="16.65" />
              </svg>
              <Input
                placeholder="Search tasks..."
                value={searchQuery}
                onChange={e => setSearchQuery(e.target.value)}
                className="pl-10"
              />
            </div>
            <Select
              options={Object.entries(difficultyLabels).map(([value, label]) => ({ value, label }))}
              value={difficultyFilter}
              onChange={e => setDifficultyFilter(e.target.value as Difficulty)}
              className="max-w-xs"
            />
            <Select
              options={Object.entries(sortLabels).map(([value, label]) => ({ value, label }))}
              value={sortBy}
              onChange={e => setSortBy(e.target.value as SortBy)}
              className="max-w-xs"
            />
          </div>
        </CardContent>
      </Card>

      {loading && filteredTasks.length === 0 ? (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {[...Array(6)].map((_, i) => (
            <Card key={i} className="animate-pulse">
              <CardContent className="p-5 space-y-3">
                <div className="h-4 bg-muted rounded w-3/4" />
                <div className="h-3 bg-muted rounded w-1/2" />
                <div className="h-3 bg-muted rounded w-1/3" />
                <div className="flex gap-2">
                  <div className="h-5 bg-muted rounded-full w-20" />
                  <div className="h-5 bg-muted rounded-full w-16" />
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      ) : filteredTasks.length === 0 ? (
        <Card>
          <CardContent className="empty-state py-16 text-center">
            <svg className="empty-state-icon mx-auto" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5">
              <path d="M17.5 19H9a7 7 0 1 1 6.71-9h1.79a4.5 4.5 0 1 1 0 9Z" />
              <line x1="12" y1="4" x2="12" y2="6" />
              <line x1="12" y1="18" x2="12" y2="20" />
            </svg>
            <h3 className="empty-state-title">No tasks found</h3>
            <p className="empty-state-description">
              {searchQuery ? 'Try adjusting your search or filters.' : 'No good first tasks available at the moment.'}
            </p>
            {searchQuery && (
              <Button variant="outline" onClick={clearFilters} className="mt-4">
                Clear search
              </Button>
            )}
          </CardContent>
        </Card>
      ) : (
        <>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {filteredTasks.map(task => {
              const difficulty = getDifficultyFromPriority(task.priority)
              const estimatedTime = getEstimatedTime(task.priority, task.tags)
              const isGoodFirstTask = task.tags.includes('good-first-task')

              return (
                <Card key={task.id} className="transition-all hover:shadow-lg hover:-translate-y-1 h-full flex flex-col">
                  <CardContent className="p-5 flex-1 flex flex-col">
                    <div className="flex items-start justify-between gap-2 mb-3">
                      <div className="flex items-center gap-2 flex-wrap">
                        {isGoodFirstTask && (
                          <Badge variant="default" className="bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-400">
                            <svg className="h-3 w-3 mr-1" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                              <path d="M12 2L2 7l10 5 10-5-10-5z" />
                              <path d="M2 17l10 5 10-5" />
                              <path d="M2 12l10 5 10-5" />
                            </svg>
                            Good First Task
                          </Badge>
                        )}
                        <Badge variant={priorityColors[task.priority] || 'default'} className="capitalize">
                          {task.priority}
                        </Badge>
                        <Badge variant={difficultyColors[difficulty]}>{difficultyLabels[difficulty]}</Badge>
                      </div>
                    </div>

                    <h3 className="card-title text-lg mb-2 line-clamp-2">{task.title}</h3>

                    {task.description && (
                      <p className="text-sm text-muted-foreground mb-4 line-clamp-3 flex-1">
                        {task.description.slice(0, 200)}{task.description.length > 200 ? '...' : ''}
                      </p>
                    )}

                    <div className="flex flex-wrap gap-2 mb-4">
                      {task.projects.slice(0, 3).map((project, i) => (
                        <Badge key={i} variant="outline" className="text-xs">{project}</Badge>
                      ))}
                      {task.projects.length > 3 && (
                        <Badge variant="outline" className="text-xs">+{task.projects.length - 3} more</Badge>
                      )}
                    </div>

                    <div className="flex items-center gap-4 text-xs text-muted-foreground mt-auto pt-3 border-t border-border">
                      <span className="flex items-center gap-1">
                        <svg className="h-3.5 w-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                          <circle cx="12" cy="12" r="10" />
                          <polyline points="12 6 12 12 16 14" />
                        </svg>
                        {estimatedTime}
                      </span>
                      {task.assignee && (
                        <span className="flex items-center gap-1">
                          <svg className="h-3.5 w-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                            <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2" />
                            <circle cx="12" cy="7" r="4" />
                          </svg>
                          {task.assignee}
                        </span>
                      )}
                    </div>
                  </CardContent>
                  <CardFooter className="pt-0">
                    <a
                      href={task.uri}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="btn btn-primary w-full justify-center"
                    >
                      <svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                        <path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6" />
                        <polyline points="15 3 21 3 21 9" />
                        <line x1="10" y1="14" x2="21" y2="3" />
                      </svg>
                      View on Phabricator
                    </a>
                  </CardFooter>
                </Card>
              )
            })}
          </div>

          {hasMore && (
            <div className="text-center py-4">
              <Button variant="outline" size="lg" onClick={handleLoadMore} disabled={loading}>
                {loading ? 'Loading...' : 'Load More Tasks'}
              </Button>
            </div>
          )}
        </>
      )}
    </div>
  )
}