import { useState } from 'react';
import {
  Alert,
  Avatar,
  Badge,
  Button,
  Card,
  Checkbox,
  Dialog,
  DropdownMenu,
  Icon,
  IconButton,
  Kbd,
  Logo,
  LogoMark,
  SegmentedControl,
  Select,
  Skeleton,
  Spinner,
  Switch,
  TextArea,
  TextField,
  ThemeToggle,
  Tooltip,
  icons,
  type IconName,
} from '@/shared/ui';

const swatches = [
  ['bg', 'bg-bg'],
  ['sidebar', 'bg-sidebar'],
  ['surface', 'bg-surface'],
  ['surface-raised', 'bg-surface-raised'],
  ['line', 'bg-line'],
  ['nav-active', 'bg-nav-active'],
  ['primary', 'bg-primary'],
  ['lavender', 'bg-lavender'],
  ['amber', 'bg-amber'],
  ['danger', 'bg-danger'],
  ['success', 'bg-success'],
  ['ink', 'bg-ink'],
  ['ink-muted', 'bg-ink-muted'],
];

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="border-line border-t py-8" data-section={title}>
      <h2 className="text-heading text-ink mb-5 font-medium">{title}</h2>
      {children}
    </section>
  );
}

/** DEV ONLY (route /_design): every shared component in every state, themeable, resizable. */
export function DesignSystemPage() {
  const [seg, setSeg] = useState('list');
  const [dlg, setDlg] = useState<null | 'danger' | 'sheet'>(null);
  const [checked, setChecked] = useState(true);
  return (
    <div className="bg-bg text-ink px-(--w-gutter) min-h-dvh py-8 md:px-11">
      <div className="mx-auto max-w-5xl">
        <header className="flex flex-wrap items-center justify-between gap-4">
          <Logo />
          <ThemeToggle />
        </header>
        <h1 className="text-display mt-8 font-medium">Design system</h1>
        <p className="text-body text-ink-muted mt-3">
          Dev-only gallery. Tokens → components → states.
        </p>

        <Section title="Colour tokens">
          <div className="grid grid-cols-3 gap-3 sm:grid-cols-5 lg:grid-cols-7">
            {swatches.map(([n, c]) => (
              <div key={n}>
                <div className={`${c} border-line rounded-control h-12 border`} />
                <p className="text-caption text-ink-muted mt-1.5">{n}</p>
              </div>
            ))}
          </div>
        </Section>

        <Section title="Typography">
          <div className="flex flex-col gap-3">
            <p className="text-display font-medium">Display 36 — Today</p>
            <p className="text-title">Title 24 — Delete this task?</p>
            <p className="text-heading">Heading 18 — Brand refresh</p>
            <p className="text-lead">Lead 16 — Capture now. Make sense of it when you’re ready.</p>
            <p className="text-row">Row 15 — Review homepage concepts</p>
            <p className="text-body text-ink-muted">
              Body 14 — Overdue and due today, with the details you need.
            </p>
            <p className="text-meta text-lavender">
              Meta 13 — 10:00 · Brand refresh · 2/4 subtasks
            </p>
            <p className="text-caption text-ink-muted uppercase tracking-[0.02em]">
              Caption 12 — Friday, October 23, 2026
            </p>
          </div>
        </Section>

        <Section title="Buttons">
          <div className="flex flex-wrap gap-3">
            <Button variant="primary" leadingIcon="add">
              Add task
            </Button>
            <Button variant="primary" trailingIcon="enter">
              Add task
            </Button>
            <Button variant="secondary">Cancel</Button>
            <Button variant="danger" leadingIcon="delete">
              Delete task
            </Button>
            <Button variant="ghost">Skip for now</Button>
            <Button variant="primary" loading>
              Saving…
            </Button>
            <Button variant="primary" disabled>
              Disabled
            </Button>
          </div>
          <div className="mt-4 flex flex-wrap gap-3">
            <IconButton icon="close" label="Close" />
            <IconButton icon="edit" label="Edit" />
            <IconButton icon="more" label="More" />
            <IconButton icon="back" label="Back" />
            <IconButton icon="search" label="Search" />
            <IconButton icon="filter" label="Filters" />
            <IconButton icon="add" label="Add" variant="primary" />
            <IconButton icon="more" label="Ghost" variant="ghost" />
          </div>
        </Section>

        <Section title="Inputs">
          <div className="grid gap-5 md:grid-cols-2">
            <TextField
              label="Task title"
              required
              placeholder="Task title"
              helper="Required · 1–120 characters"
            />
            <TextField
              label="Project name"
              required
              defaultValue="Brand refresh"
              error="This project name is already in use."
            />
            <TextField
              label="Password"
              type="password"
              defaultValue="secret-secret"
              endAdornment={
                <Button variant="ghost" className="h-8 px-2" leadingIcon="eye">
                  Show
                </Button>
              }
            />
            <Select label="Priority" defaultValue="medium">
              <option value="high">High</option>
              <option value="medium">Medium</option>
              <option value="low">Low</option>
            </Select>
            <div className="md:col-span-2">
              <TextArea label="Description" placeholder="Add a short description" />
            </div>
          </div>
          <div className="mt-6 flex flex-wrap items-center gap-8">
            <Checkbox
              label="Keep this task selected"
              checked={checked}
              onChange={(e) => setChecked(e.target.checked)}
            />
            <Checkbox label="Unchecked" />
            <Checkbox shape="circle" aria-label="Complete task" />
            <Checkbox shape="circle" aria-label="Completed task" defaultChecked />
            <Switch label="Due reminders" defaultChecked />
            <Switch label="Reduce motion" />
          </div>
          <div className="mt-6">
            <SegmentedControl
              label="View"
              value={seg}
              onChange={setSeg}
              options={[
                { value: 'calendar', label: 'Calendar' },
                { value: 'list', label: 'List' },
              ]}
            />
          </div>
        </Section>

        <Section title="Dropdown · Badges · Tooltip · Avatar">
          <div className="flex flex-wrap items-center gap-4">
            <DropdownMenu
              trigger={
                <Button variant="secondary" trailingIcon="down">
                  Priority: All
                </Button>
              }
              align="start"
              items={[
                { key: 'h', label: 'High', icon: 'flag', selected: true, onSelect: () => {} },
                { key: 'm', label: 'Medium', icon: 'flag', onSelect: () => {} },
                {
                  key: 'd',
                  label: 'Delete task',
                  icon: 'delete',
                  destructive: true,
                  onSelect: () => {},
                },
              ]}
            />
            <Badge variant="primary" icon="today">
              Today, 10:00
            </Badge>
            <Badge variant="lavender" icon="tag">
              Brand refresh
            </Badge>
            <Badge variant="amber">Personal</Badge>
            <Badge variant="danger" icon="warning">
              Overdue
            </Badge>
            <Badge variant="success" icon="success">
              Done
            </Badge>
            <Badge>Medium</Badge>
            <Tooltip content="Search (⌘K)">
              <IconButton icon="search" label="Search" tooltip={false} />
            </Tooltip>
            <Avatar name="Jamie Lee" />
            <Kbd>⌘K</Kbd>
          </div>
        </Section>

        <Section title="Cards · Alerts">
          <div className="grid gap-4 md:grid-cols-2">
            <Card>
              <p className="text-row">Default card</p>
              <p className="text-meta text-ink-muted mt-1">surface · border · 12px</p>
            </Card>
            <Card selected>
              <p className="text-row">Selected / focus card</p>
              <p className="text-meta text-ink-muted mt-1">2px cyan outline</p>
            </Card>
            <Alert tone="success" title="Changes saved">
              Your latest changes are saved.
            </Alert>
            <Alert tone="info" title="Personal tasks stay private">
              Group work stays in its own workspace.
            </Alert>
            <Alert tone="warning" title="Unsaved changes">
              Save your changes before leaving this form.
            </Alert>
            <Alert tone="error" title="Changes weren’t saved">
              Your edits are still here. Please try again.
            </Alert>
          </div>
        </Section>

        <Section title="Dialogs · Loading">
          <div className="flex flex-wrap items-center gap-3">
            <Button onClick={() => setDlg('danger')}>Delete dialog</Button>
            <Button onClick={() => setDlg('sheet')}>Sheet</Button>
            <Spinner label="Loading" />
            <div className="flex w-64 flex-col gap-2">
              <Skeleton className="h-3 w-full" />
              <Skeleton className="h-3 w-2/3" />
            </div>
            <LogoMark size={48} />
          </div>
          <Dialog
            open={dlg === 'danger'}
            onClose={() => setDlg(null)}
            icon="delete"
            tone="danger"
            title="Delete this task?"
            description="Delete “Review homepage concepts” and its 4 subtasks? You can restore them with Undo in the confirmation toast."
            actions={
              <>
                <Button autoFocus onClick={() => setDlg(null)}>
                  Cancel
                </Button>
                <Button variant="danger" onClick={() => setDlg(null)}>
                  Delete task
                </Button>
              </>
            }
          />
          <Dialog
            open={dlg === 'sheet'}
            onClose={() => setDlg(null)}
            variant="sheet"
            showClose
            title="Filter your tasks"
            actions={
              <Button variant="primary" onClick={() => setDlg(null)}>
                Show 5 tasks
              </Button>
            }
          >
            <p className="text-body text-ink-muted">
              Bottom sheet on mobile, centred modal from 768px.
            </p>
          </Dialog>
        </Section>

        <Section title="Icons — one library (lucide), 1.5px stroke · sizes 16 / 20 / 24">
          <div className="grid grid-cols-4 gap-4 sm:grid-cols-6 lg:grid-cols-8">
            {(Object.keys(icons) as IconName[]).map((n) => (
              <div key={n} className="text-ink-muted flex flex-col items-center gap-2">
                <Icon name={n} size="lg" />
                <span className="text-caption">{n}</span>
              </div>
            ))}
          </div>
          <div className="text-ink-muted mt-5 flex items-end gap-6">
            <Icon name="inbox" size="sm" />
            <Icon name="inbox" size="md" />
            <Icon name="inbox" size="lg" />
          </div>
        </Section>
      </div>
    </div>
  );
}
