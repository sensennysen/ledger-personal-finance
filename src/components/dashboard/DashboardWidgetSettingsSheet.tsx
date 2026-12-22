import { ArrowDown, ArrowUp, GripVertical, SlidersHorizontal } from 'lucide-react'
import { createPortal } from 'react-dom'
import { DASHBOARD_WIDGET_LABELS, type DashboardWidgetKey } from '@/hooks/useDashboardPrefs'
import { cn } from '@/lib/utils'
import { Button } from '@/components/ui/button'
import { Switch } from '@/components/ui/switch'
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetTrigger } from '@/components/ui/sheet'

interface DashboardWidgetSettingsSheetProps {
  widgetOrder: DashboardWidgetKey[]
  widgets: Record<DashboardWidgetKey, boolean>
  isDesktopDrag: boolean
  draggedWidget: DashboardWidgetKey | null
  dropTargetWidget: DashboardWidgetKey | null
  setDraggedWidget: (widget: DashboardWidgetKey | null) => void
  setDropTargetWidget: (widget: DashboardWidgetKey | null) => void
  moveWidget: (key: DashboardWidgetKey, direction: -1 | 1) => void
  reorderWidget: (sourceKey: DashboardWidgetKey, targetKey: DashboardWidgetKey) => void
  toggleWidget: (key: DashboardWidgetKey) => void
  setWidgetControlRef: (key: DashboardWidgetKey) => (node: HTMLElement | null) => void
}

export function DashboardWidgetSettingsSheet({
  widgetOrder,
  widgets,
  isDesktopDrag,
  draggedWidget,
  dropTargetWidget,
  setDraggedWidget,
  setDropTargetWidget,
  moveWidget,
  reorderWidget,
  toggleWidget,
  setWidgetControlRef,
}: DashboardWidgetSettingsSheetProps) {
  const trigger = isDesktopDrag
    ? <SheetTrigger render={<Button variant="outline" className="shrink-0" />}><SlidersHorizontal />Customize</SheetTrigger>
    : <SheetTrigger render={<Button variant="ghost" size="icon" className="shrink-0" aria-label="Customize Home" />}><SlidersHorizontal /></SheetTrigger>
  const mobileTools = document.getElementById('mobile-dashboard-tools')

  return (
    <Sheet>
      {!isDesktopDrag && mobileTools ? createPortal(trigger, mobileTools) : trigger}
      <SheetContent className="w-80 sm:max-w-80">
        <SheetHeader>
          <SheetTitle>Customize Home</SheetTitle>
        </SheetHeader>
        <div className="px-4 pb-4 space-y-1">
          {widgetOrder.map((key, index) => (
            <div
              key={key}
              ref={setWidgetControlRef(key)}
              onDragStart={() => {
                setDraggedWidget(key)
                setDropTargetWidget(null)
              }}
              onDragEnter={() => {
                if (draggedWidget && draggedWidget !== key) setDropTargetWidget(key)
              }}
              onDragOver={(event) => {
                event.preventDefault()
                if (draggedWidget && draggedWidget !== key) setDropTargetWidget(key)
              }}
              onDrop={() => {
                if (draggedWidget) reorderWidget(draggedWidget, key)
                setDraggedWidget(null)
                setDropTargetWidget(null)
              }}
              onDragEnd={() => {
                setDraggedWidget(null)
                setDropTargetWidget(null)
              }}
              className={cn(
                'reorder-motion flex items-center gap-2 py-2.5 px-2 -mx-2 border border-transparent border-b-border/40 last:border-b-transparent rounded-md',
                draggedWidget === key && 'is-dragging bg-muted/70',
                dropTargetWidget === key && 'is-drop-target'
              )}
            >
              <span draggable={isDesktopDrag} className="hidden md:block" aria-label={`Drag ${DASHBOARD_WIDGET_LABELS[key]}`}><GripVertical className="reorder-handle size-5 text-input cursor-grab" /></span>
              <span className="text-sm flex-1">{DASHBOARD_WIDGET_LABELS[key]}</span>
              <div className="flex items-center gap-1 md:hidden">
                <Button variant="ghost" size="icon-xs" aria-label={`Move ${DASHBOARD_WIDGET_LABELS[key]} up`} onClick={() => moveWidget(key, -1)} disabled={index === 0}>
                  <ArrowUp className="size-3.5" />
                </Button>
                <Button
                  variant="ghost"
                  size="icon-xs"
                  aria-label={`Move ${DASHBOARD_WIDGET_LABELS[key]} down`}
                  onClick={() => moveWidget(key, 1)}
                  disabled={index === widgetOrder.length - 1}
                >
                  <ArrowDown className="size-3.5" />
                </Button>
              </div>
              <Switch aria-label={`Show ${DASHBOARD_WIDGET_LABELS[key]}`} checked={widgets[key]} onCheckedChange={() => toggleWidget(key)} />
            </div>
          ))}
        </div>
      </SheetContent>
    </Sheet>
  )
}
