import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card'

export default function PurchasingPage() {
  return (
    <div className="space-y-6">
      <div className="space-y-2">
        <p className="ia-label">Procurement</p>
        <h1 className="text-2xl font-bold text-ia-on-surface">Purchasing</h1>
        <p className="text-sm text-ia-secondary">
          Supplier orders and receiving workflows.
        </p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Coming in Phase 5</CardTitle>
          <CardDescription>
            Purchase orders, supplier catalog, and goods receipt will land here.
          </CardDescription>
        </CardHeader>
        <CardContent className="text-sm text-ia-secondary">
          Navigation is wired for admin and superadmin roles so the app shell
          matches the finished information architecture.
        </CardContent>
      </Card>
    </div>
  )
}
