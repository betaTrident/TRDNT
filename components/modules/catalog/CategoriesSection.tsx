'use client'

import { useState } from 'react'

import { Button } from '@/components/ui/button'
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card'
import { PageEmptyState } from '@/components/ui/page-state'
import type { Database } from '@/types/database.types'

import { CategoryDialog } from './CategoryDialog'

type CategoryRow = Database['public']['Tables']['categories']['Row']

type CategoriesSectionProps = {
  categories: CategoryRow[]
  canWrite: boolean
  onMutate: () => void
}

export function CategoriesSection({
  categories,
  canWrite,
  onMutate,
}: CategoriesSectionProps) {
  const [dialogOpen, setDialogOpen] = useState(false)

  return (
    <>
      <Card>
        <CardHeader className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
          <div className="space-y-1">
            <CardTitle>Categories</CardTitle>
            <CardDescription>
              {categories.length} active categor
              {categories.length === 1 ? 'y' : 'ies'}
            </CardDescription>
          </div>
          {canWrite ? (
            <Button type="button" onClick={() => setDialogOpen(true)}>
              Add category
            </Button>
          ) : null}
        </CardHeader>
        <CardContent>
          {categories.length === 0 ? (
            <PageEmptyState
              title="No categories yet"
              description="Apply the Phase 2 seed migration or create your first category to organize products."
              action={
                canWrite ? (
                  <Button type="button" onClick={() => setDialogOpen(true)}>
                    Add category
                  </Button>
                ) : undefined
              }
            />
          ) : (
            <ul className="divide-y divide-border rounded-md border border-border">
              {categories.map((category) => (
                <li
                  key={category.id}
                  className="flex items-start justify-between gap-4 px-4 py-3"
                >
                  <div>
                    <p className="font-medium text-ia-on-surface">
                      {category.name}
                    </p>
                    {category.description ? (
                      <p className="mt-1 text-sm text-ia-secondary">
                        {category.description}
                      </p>
                    ) : null}
                  </div>
                  <span className="text-xs text-ia-secondary">
                    Order {category.sort_order}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </CardContent>
      </Card>

      <CategoryDialog
        open={dialogOpen}
        onOpenChange={setDialogOpen}
        onSuccess={onMutate}
      />
    </>
  )
}
