import { useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowDown,
  ArrowUp,
  ExternalLink,
  FileArchive,
  ImagePlus,
  Layers,
  Pencil,
  Plus,
  Search,
  Star,
  Trash2,
  Upload,
} from 'lucide-react';
import SeoHead from '../../components/SeoHead';
import Drawer from '../../components/Drawer';
import ConfirmDialog from '../../components/ConfirmDialog';
import SafeImage from '../../components/SafeImage';
import { EmptyState } from '../../components/States';
import { useStore } from '../../context/StoreContext';
import { useToast } from '../../context/ToastContext';
import {
  CATEGORIES,
  LANGUAGE_OPTIONS,
  MAX_IMAGES_PER_TEMPLATE,
  STACK_OPTIONS,
} from '../../utils/constants';
import { formatCurrency, formatFileSize, generateId, slugify } from '../../utils/format';
import { isSafeHttpUrl } from '../../utils/validation';
import { normalizeError } from '../../services/api';

// URL ya file name ki extension se image ka mimeType nikalta hai
function mimeTypeFromPath(value = '') {
  const path = value.split(/[?#]/)[0].toLowerCase();
  if (path.endsWith('.png')) return 'image/png';
  if (path.endsWith('.webp')) return 'image/webp';
  if (/\.jpe?g$/.test(path)) return 'image/jpeg';
  return null;
}

function emptyForm() {
  return {
    title: '',
    slug: '',
    slugTouched: false,
    tagline: '',
    description: '',
    category: CATEGORIES[0],
    version: '1.0.0',
    priceStandard: 25,
    priceExtended: 59,
    demoUrl: '',
    stack: ['React 18', 'JavaScript', 'Vite', 'Tailwind CSS'],
    languages: ['English', 'Arabic RTL'],
    supportsDarkMode: true,
    images: [],
    coverImageId: null,
    zipFile: null,
    isPublished: false,
    isFeatured: false,
  };
}

export default function AdminTemplatesPage() {
  const { templates, createTemplate, updateTemplate, deleteTemplate, uploadImage, uploadZip } =
    useStore();
  const { pushToast } = useToast();

  const [search, setSearch] = useState('');
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [form, setForm] = useState(emptyForm);
  const [externalImgUrl, setExternalImgUrl] = useState('');
  const [dragActive, setDragActive] = useState(false);
  const [uploadingImages, setUploadingImages] = useState(false);
  const [uploadingZip, setUploadingZip] = useState(false);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState('');
  const [deleteTarget, setDeleteTarget] = useState(null);

  const imageInputRef = useRef(null);
  const zipInputRef = useRef(null);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return templates;
    return templates.filter((t) =>
      [t.title, t.slug, t.category, t.tagline].join(' ').toLowerCase().includes(q)
    );
  }, [templates, search]);

  const openCreate = () => {
    setEditingId(null);
    setForm(emptyForm());
    setFormError('');
    setExternalImgUrl('');
    setDrawerOpen(true);
  };

  const openEdit = (tpl) => {
    setEditingId(tpl.id);
    setForm({
      title: tpl.title || '',
      slug: tpl.slug || '',
      slugTouched: true,
      tagline: tpl.tagline || '',
      description: tpl.description || '',
      category: tpl.category || CATEGORIES[0],
      version: tpl.version || '1.0.0',
      priceStandard: Number(tpl.priceStandard ?? 0),
      priceExtended: Number(tpl.priceExtended ?? 0),
      demoUrl: tpl.demoUrl || '',
      stack: Array.isArray(tpl.stack) ? [...tpl.stack] : [],
      languages: Array.isArray(tpl.languages) ? [...tpl.languages] : ['English'],
      supportsDarkMode: tpl.supportsDarkMode !== false,
      images: Array.isArray(tpl.images) ? [...tpl.images] : [],
      coverImageId: tpl.coverImageId || tpl.images?.[0]?.id || null,
      zipFile: tpl.zipFile || null,
      isPublished: Boolean(tpl.isPublished),
      isFeatured: Boolean(tpl.isFeatured),
    });
    setFormError('');
    setExternalImgUrl('');
    setDrawerOpen(true);
  };

  const toggleMulti = (field, item) => {
    setForm((prev) => {
      const current = prev[field] || [];
      const exists = current.includes(item);
      return {
        ...prev,
        [field]: exists ? current.filter((x) => x !== item) : [...current, item],
      };
    });
  };

  const handleImageFiles = async (fileList) => {
    const files = Array.from(fileList || []);
    if (!files.length) return;
    const remaining = MAX_IMAGES_PER_TEMPLATE - form.images.length;
    if (remaining <= 0) {
      pushToast(`Maximum ${MAX_IMAGES_PER_TEMPLATE} screenshots allowed.`, 'warning');
      return;
    }
    const batch = files.slice(0, remaining);
    setUploadingImages(true);
    setFormError('');
    const uploaded = [];
    try {
      for (const file of batch) {
        const res = await uploadImage(file);
        uploaded.push({
          id: res.id,
          url: res.url,
          name: res.name,
          size: res.size,
          mimeType: res.mimeType || file.type,
          alt: `${form.title || 'Template'} screenshot`,
        });
      }
    } catch (err) {
      const msg = normalizeError(err).message;
      setFormError(msg);
      pushToast(msg, 'error');
    } finally {
      if (uploaded.length) {
        setForm((prev) => {
          const nextImages = [...prev.images, ...uploaded];
          return {
            ...prev,
            images: nextImages,
            coverImageId: prev.coverImageId || nextImages[0].id,
          };
        });
        pushToast(`Uploaded ${uploaded.length} screenshot(s).`, 'success');
      }
      setUploadingImages(false);
    }
  };

  const handleAddExternalImage = () => {
    const trimmed = externalImgUrl.trim();
    if (!trimmed) return;
    if (!isSafeHttpUrl(trimmed)) {
      setFormError('External image URL must start with https:// or http://.');
      return;
    }
    if (form.images.length >= MAX_IMAGES_PER_TEMPLATE) {
      setFormError(`Maximum ${MAX_IMAGES_PER_TEMPLATE} screenshots allowed.`);
      return;
    }
    const mimeType = mimeTypeFromPath(trimmed);
    if (!mimeType) {
      setFormError('Image URL must end with .png, .jpg, .jpeg or .webp.');
      return;
    }
    const newImg = {
      id: generateId('extimg'),
      url: trimmed,
      mimeType,
      name: 'External screenshot',
      size: 0,
      alt: `${form.title || 'Template'} screenshot`,
    };
    setForm((prev) => ({
      ...prev,
      images: [...prev.images, newImg],
      coverImageId: prev.coverImageId || newImg.id,
    }));
    setExternalImgUrl('');
    setFormError('');
  };

  const moveImage = (idx, direction) => {
    setForm((prev) => {
      const list = [...prev.images];
      const target = idx + direction;
      if (target < 0 || target >= list.length) return prev;
      [list[idx], list[target]] = [list[target], list[idx]];
      return { ...prev, images: list };
    });
  };

  const removeImage = (id) => {
    setForm((prev) => {
      const nextImages = prev.images.filter((img) => img.id !== id);
      const nextCover =
        prev.coverImageId === id ? nextImages[0]?.id || null : prev.coverImageId;
      return { ...prev, images: nextImages, coverImageId: nextCover };
    });
  };

  const handleZipSelect = async (file) => {
    if (!file) return;
    setUploadingZip(true);
    setFormError('');
    try {
      const uploaded = await uploadZip(file);
      setForm((prev) => ({ ...prev, zipFile: uploaded }));
      pushToast(`Archive "${uploaded.name}" saved.`, 'success');
    } catch (err) {
      const msg = normalizeError(err).message;
      setFormError(msg);
      pushToast(msg, 'error');
    } finally {
      setUploadingZip(false);
    }
  };

  const handleSave = async (e) => {
    e.preventDefault();
    setFormError('');

    if (form.isPublished) {
      if (form.images.length === 0 || !form.coverImageId) {
        setFormError('Upload at least one screenshot and select a cover image before publishing.');
        return;
      }
      if (!form.zipFile?.id && !form.zipFile?.url) {
        setFormError('Upload a source .zip archive before publishing.');
        return;
      }
    }

    setSaving(true);
    try {
      const payload = {
        title: form.title,
        slug: form.slug || slugify(form.title),
        tagline: form.tagline,
        description: form.description,
        category: form.category,
        version: form.version,
        priceStandard: Number(form.priceStandard),
        priceExtended: Number(form.priceExtended),
        demoUrl: form.demoUrl,
        stack: form.stack,
        languages: form.languages,
        supportsDarkMode: form.supportsDarkMode,
        // purani images mein mimeType na ho to name/URL se bhar do
        images: form.images.map((img) => ({
          ...img,
          mimeType: img.mimeType || mimeTypeFromPath(img.name) || mimeTypeFromPath(img.url),
        })),
        coverImageId: form.coverImageId || form.images[0]?.id || null,
        zipFile: form.zipFile,
        isPublished: form.isPublished,
        isFeatured: form.isFeatured,
      };

      if (editingId) {
        await updateTemplate(editingId, payload);
        pushToast('Template updated.', 'success');
      } else {
        await createTemplate(payload);
        pushToast('Template created.', 'success');
      }
      setDrawerOpen(false);
    } catch (err) {
      setFormError(normalizeError(err).message);
    } finally {
      setSaving(false);
    }
  };


  const handleDelete = async () => {
    if (!deleteTarget) return;
    try {
      await deleteTemplate(deleteTarget.id);
      pushToast(`Deleted "${deleteTarget.title}".`, 'info');
      setDeleteTarget(null);
    } catch (err) {
      pushToast(normalizeError(err).message, 'error');
    }
  };

  return (
    <div className="space-y-6">
      <SeoHead title="Templates — Admin" noIndex />

      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold text-ink sm:text-3xl">Templates</h1>
          <p className="mt-1 text-sm text-ink-muted">
            Manage catalog listings, up to 10 screenshots, cover image, and source .zip archives.
          </p>
        </div>
        <button
          type="button"
          onClick={openCreate}
          className="inline-flex items-center gap-2 rounded-lg bg-brand px-4 py-2.5 text-sm font-semibold text-brand-ink transition-colors hover:bg-brand-hover whitespace-nowrap"
        >
          <Plus className="h-4 w-4" aria-hidden="true" />
          Add Template
        </button>
      </div>

      {/* Search */}
      <div className="relative max-w-md">
        <Search
          className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-muted"
          aria-hidden="true"
        />
        <label htmlFor="admin-tpl-search" className="sr-only">
          Search templates
        </label>
        <input
          id="admin-tpl-search"
          type="search"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search by title, slug, or category..."
          className="h-10 w-full rounded-lg border border-line bg-surface pl-9 pr-3 text-sm text-ink focus:border-brand focus:outline-none"
        />
      </div>

      {filtered.length === 0 ? (
        <EmptyState
          icon={Layers}
          title={templates.length === 0 ? 'No templates yet' : 'No matching templates'}
          description={
            templates.length === 0
              ? 'Create your first template with screenshots and a source .zip archive. Drafts stay hidden from the public storefront.'
              : 'Try a different search term.'
          }
          actionLabel={templates.length === 0 ? 'Add First Template' : undefined}
          onAction={templates.length === 0 ? openCreate : undefined}
        />
      ) : (
        <div className="overflow-hidden rounded-xl border border-line bg-surface shadow-[var(--shadow-card)]">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[720px] text-left text-sm">
              <thead className="border-b border-line bg-surface-alt text-xs font-semibold uppercase tracking-wide text-ink-muted">
                <tr>
                  <th className="px-4 py-3">Template</th>
                  <th className="px-4 py-3">Category</th>
                  <th className="px-4 py-3 text-right">Standard</th>
                  <th className="px-4 py-3 text-right">Extended</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3">Archive</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {filtered.map((tpl) => {
                  const cover =
                    (tpl.images || []).find((i) => i.id === tpl.coverImageId) || tpl.images?.[0];
                  return (
                    <tr key={tpl.id} className="hover:bg-surface-alt/50">
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-3">
                          <div className="h-10 w-16 shrink-0 overflow-hidden rounded border border-line bg-surface-alt">
                            <SafeImage
                              src={cover?.url}
                              alt=""
                              fallbackTitle=""
                              className="h-full w-full object-cover"
                            />
                          </div>
                          <div className="min-w-0">
                            <p className="truncate font-semibold text-ink">{tpl.title}</p>
                            <p className="truncate font-mono text-xs text-ink-muted">
                              {tpl.slug} · v{tpl.version}
                            </p>
                          </div>
                        </div>
                      </td>
                      <td className="px-4 py-3 text-ink-muted">{tpl.category}</td>
                      <td className="px-4 py-3 text-right font-medium text-ink tabular-nums">
                        {formatCurrency(tpl.priceStandard, { allowFreeLabel: true })}
                      </td>
                      <td className="px-4 py-3 text-right font-medium text-ink tabular-nums">
                        {formatCurrency(tpl.priceExtended, { allowFreeLabel: true })}
                      </td>
                      <td className="px-4 py-3 text-xs">
                        <span
                          className={
                            tpl.isPublished
                              ? 'font-medium text-emerald-700 dark:text-emerald-400'
                              : 'font-medium text-ink-muted'
                          }
                        >
                          {tpl.isPublished ? 'Published' : 'Draft'}
                        </span>
                        {tpl.isFeatured && (
                          <span className="ml-1.5 text-amber-600 dark:text-amber-400">
                            · Featured
                          </span>
                        )}
                      </td>
                      <td className="px-4 py-3 text-xs text-ink-muted">
                        {tpl.zipFile?.name ? (
                          <span className="font-mono">{tpl.images?.length || 0} img · .zip</span>
                        ) : (
                          <span className="text-amber-700 dark:text-amber-400">Missing .zip</span>
                        )}
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex items-center justify-end gap-1">
                          <Link
                            to={`/templates/${tpl.slug}`}
                            className="rounded-lg p-1.5 text-ink-muted transition-colors hover:bg-surface-alt hover:text-ink"
                            title="Preview page"
                            aria-label={`Preview ${tpl.title}`}
                          >
                            <ExternalLink className="h-4 w-4" />
                          </Link>
                          <button
                            type="button"
                            onClick={() => openEdit(tpl)}
                            className="rounded-lg p-1.5 text-ink-muted transition-colors hover:bg-surface-alt hover:text-ink"
                            title="Edit template"
                            aria-label={`Edit ${tpl.title}`}
                          >
                            <Pencil className="h-4 w-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setDeleteTarget(tpl)}
                            className="rounded-lg p-1.5 text-ink-muted transition-colors hover:bg-red-50 hover:text-red-600 dark:hover:bg-red-950/40 dark:hover:text-red-400"
                            title="Delete template"
                            aria-label={`Delete ${tpl.title}`}
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Add/Edit Drawer */}
      <Drawer
        isOpen={drawerOpen}
        onClose={() => setDrawerOpen(false)}
        title={editingId ? 'Edit Template' : 'Add New Template'}
        description="Images and .zip archives are stored in IndexedDB in demo mode. Publishing requires a cover screenshot and source .zip."
        widthClass="max-w-3xl"
      >
        <form onSubmit={handleSave} className="space-y-6">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="tpl-title" className="block text-xs font-medium text-ink-muted">
                Title *
              </label>
              <input
                id="tpl-title"
                type="text"
                required
                value={form.title}
                onChange={(e) => {
                  const title = e.target.value;
                  setForm((p) => ({
                    ...p,
                    title,
                    slug: p.slugTouched ? p.slug : slugify(title),
                  }));
                }}
                placeholder="Atlas RTL SaaS Starter"
                className="mt-1 h-10 w-full rounded-lg border border-line bg-canvas px-3 text-sm text-ink focus:border-brand focus:outline-none"
              />
            </div>

            <div>
              <label htmlFor="tpl-slug" className="block text-xs font-medium text-ink-muted">
                Unique slug *
              </label>
              <input
                id="tpl-slug"
                type="text"
                required
                value={form.slug}
                onChange={(e) =>
                  setForm((p) => ({ ...p, slug: slugify(e.target.value), slugTouched: true }))
                }
                placeholder="atlas-rtl-saas-starter"
                className="mt-1 h-10 w-full rounded-lg border border-line bg-canvas px-3 font-mono text-sm text-ink focus:border-brand focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label htmlFor="tpl-tagline" className="block text-xs font-medium text-ink-muted">
              Tagline *
            </label>
            <input
              id="tpl-tagline"
              type="text"
              required
              value={form.tagline}
              onChange={(e) => setForm((p) => ({ ...p, tagline: e.target.value }))}
              placeholder="Multilingual React + Tailwind SaaS dashboard with Arabic RTL and dark mode."
              className="mt-1 h-10 w-full rounded-lg border border-line bg-canvas px-3 text-sm text-ink focus:border-brand focus:outline-none"
            />
          </div>

          <div>
            <label htmlFor="tpl-desc" className="block text-xs font-medium text-ink-muted">
              Description (rendered strictly as plain text)
            </label>
            <textarea
              id="tpl-desc"
              rows={4}
              value={form.description}
              onChange={(e) => setForm((p) => ({ ...p, description: e.target.value }))}
              placeholder="Describe pages, folder structure, localization setup, and included documentation..."
              className="mt-1 w-full rounded-lg border border-line bg-canvas px-3 py-2 text-sm text-ink focus:border-brand focus:outline-none"
            />
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-4">
            <div className="sm:col-span-2">
              <label htmlFor="tpl-cat" className="block text-xs font-medium text-ink-muted">
                Category
              </label>
              <select
                id="tpl-cat"
                value={form.category}
                onChange={(e) => setForm((p) => ({ ...p, category: e.target.value }))}
                className="mt-1 h-10 w-full rounded-lg border border-line bg-canvas px-3 text-sm text-ink focus:border-brand focus:outline-none"
              >
                {CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="tpl-ver" className="block text-xs font-medium text-ink-muted">
                Version
              </label>
              <input
                id="tpl-ver"
                type="text"
                value={form.version}
                onChange={(e) => setForm((p) => ({ ...p, version: e.target.value }))}
                className="mt-1 h-10 w-full rounded-lg border border-line bg-canvas px-3 font-mono text-sm text-ink focus:border-brand focus:outline-none"
              />
            </div>
            <div>
              <label htmlFor="tpl-demo" className="block text-xs font-medium text-ink-muted">
                Live preview URL
              </label>
              <input
                id="tpl-demo"
                type="url"
                value={form.demoUrl}
                onChange={(e) => setForm((p) => ({ ...p, demoUrl: e.target.value }))}
                placeholder="https://..."
                className="mt-1 h-10 w-full rounded-lg border border-line bg-canvas px-3 text-sm text-ink focus:border-brand focus:outline-none"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="tpl-price-std" className="block text-xs font-medium text-ink-muted">
                Standard price USD (suggested $19–$25, $0 allowed)
              </label>
              <input
                id="tpl-price-std"
                type="number"
                required
                min="0"
                step="0.01"
                value={form.priceStandard}
                onChange={(e) => setForm((p) => ({ ...p, priceStandard: e.target.value }))}
                className="mt-1 h-10 w-full rounded-lg border border-line bg-canvas px-3 font-mono text-sm text-ink tabular-nums focus:border-brand focus:outline-none"
              />
            </div>
            <div>
              <label htmlFor="tpl-price-ext" className="block text-xs font-medium text-ink-muted">
                Agency Extended price USD (suggested $49–$59)
              </label>
              <input
                id="tpl-price-ext"
                type="number"
                required
                min="0"
                step="0.01"
                value={form.priceExtended}
                onChange={(e) => setForm((p) => ({ ...p, priceExtended: e.target.value }))}
                className="mt-1 h-10 w-full rounded-lg border border-line bg-canvas px-3 font-mono text-sm text-ink tabular-nums focus:border-brand focus:outline-none"
              />
            </div>
          </div>

          {/* Stack & Languages */}
          <div className="grid grid-cols-1 gap-6 sm:grid-cols-2">
            <div>
              <p className="text-xs font-medium text-ink-muted">Stack</p>
              <div className="mt-2 flex flex-wrap gap-2">
                {STACK_OPTIONS.map((item) => {
                  const active = form.stack.includes(item);
                  return (
                    <button
                      key={item}
                      type="button"
                      onClick={() => toggleMulti('stack', item)}
                      aria-pressed={active}
                      className={`rounded-lg border px-2.5 py-1 text-xs font-medium transition-colors ${active
                          ? 'border-brand bg-brand-soft text-brand-soft-ink'
                          : 'border-line bg-canvas text-ink-muted hover:text-ink'
                        }`}
                    >
                      {item}
                    </button>
                  );
                })}
              </div>
            </div>

            <div>
              <p className="text-xs font-medium text-ink-muted">Languages</p>
              <div className="mt-2 flex flex-wrap gap-2">
                {LANGUAGE_OPTIONS.map((lang) => {
                  const active = form.languages.includes(lang);
                  return (
                    <button
                      key={lang}
                      type="button"
                      onClick={() => toggleMulti('languages', lang)}
                      aria-pressed={active}
                      className={`rounded-lg border px-2.5 py-1 text-xs font-medium transition-colors ${active
                          ? 'border-brand bg-brand-soft text-brand-soft-ink'
                          : 'border-line bg-canvas text-ink-muted hover:text-ink'
                        }`}
                    >
                      {lang}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Screenshots Uploader */}
          <div className="space-y-3 border-t border-line pt-5">
            <div className="flex items-center justify-between gap-2">
              <p className="text-sm font-semibold text-ink">
                Screenshots ({form.images.length}/{MAX_IMAGES_PER_TEMPLATE})
              </p>
              <span className="text-xs text-ink-muted">WebP, PNG, or JPG · max 5 MB each</span>
            </div>

            <div
              onDragOver={(e) => {
                e.preventDefault();
                setDragActive(true);
              }}
              onDragLeave={() => setDragActive(false)}
              onDrop={(e) => {
                e.preventDefault();
                setDragActive(false);
                handleImageFiles(e.dataTransfer.files);
              }}
              className={`flex flex-col items-center justify-center rounded-xl border-2 border-dashed p-6 text-center transition-colors ${dragActive ? 'border-brand bg-brand-soft' : 'border-line bg-canvas'
                }`}
            >
              <ImagePlus className="h-6 w-6 text-ink-muted" aria-hidden="true" />
              <p className="mt-2 text-xs text-ink-muted">
                Drag and drop screenshots here, or{' '}
                <button
                  type="button"
                  onClick={() => imageInputRef.current?.click()}
                  className="font-semibold text-brand underline underline-offset-4"
                >
                  browse files
                </button>
              </p>
              <input
                ref={imageInputRef}
                type="file"
                accept=".webp,.png,.jpg,.jpeg,image/webp,image/png,image/jpeg"
                multiple
                className="hidden"
                onChange={(e) => {
                  handleImageFiles(e.target.files);
                  e.target.value = '';
                }}
              />
              {uploadingImages && (
                <p className="mt-2 text-xs font-medium text-brand">Uploading screenshots...</p>
              )}
            </div>

            <div className="flex gap-2">
              <input
                type="url"
                value={externalImgUrl}
                onChange={(e) => setExternalImgUrl(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    handleAddExternalImage();
                  }
                }}
                placeholder="Or paste an external https:// image URL"
                className="h-9 flex-1 rounded-lg border border-line bg-canvas px-3 text-xs text-ink focus:border-brand focus:outline-none"
              />
              <button
                type="button"
                onClick={handleAddExternalImage}
                className="h-9 rounded-lg border border-line bg-surface-alt px-3 text-xs font-semibold text-ink hover:border-brand"
              >
                Add URL
              </button>
            </div>

            {form.images.length > 0 && (
              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                {form.images.map((img, idx) => {
                  const isCover = form.coverImageId === img.id;
                  return (
                    <div
                      key={img.id}
                      className={`flex items-center gap-3 rounded-lg border p-2 ${isCover ? 'border-brand bg-brand-soft/60' : 'border-line bg-canvas'
                        }`}
                    >
                      <div className="h-14 w-20 shrink-0 overflow-hidden rounded border border-line bg-surface-alt">
                        <SafeImage
                          src={img.url}
                          alt={img.alt || ''}
                          fallbackTitle=""
                          className="h-full w-full object-cover"
                        />
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-xs font-medium text-ink">
                          {img.name || `Image ${idx + 1}`}
                        </p>
                        <button
                          type="button"
                          onClick={() => setForm((p) => ({ ...p, coverImageId: img.id }))}
                          className={`mt-1 inline-flex items-center gap-1 text-[11px] font-medium ${isCover ? 'text-brand' : 'text-ink-muted hover:text-ink'
                            }`}
                        >
                          <Star
                            className={`h-3 w-3 ${isCover ? 'fill-current' : ''}`}
                            aria-hidden="true"
                          />
                          {isCover ? 'Cover Image' : 'Set as Cover'}
                        </button>
                      </div>
                      <div className="flex flex-col gap-0.5">
                        <button
                          type="button"
                          onClick={() => moveImage(idx, -1)}
                          disabled={idx === 0}
                          className="rounded p-1 text-ink-muted hover:bg-surface-alt disabled:opacity-30"
                          aria-label="Move image up"
                        >
                          <ArrowUp className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => moveImage(idx, 1)}
                          disabled={idx === form.images.length - 1}
                          className="rounded p-1 text-ink-muted hover:bg-surface-alt disabled:opacity-30"
                          aria-label="Move image down"
                        >
                          <ArrowDown className="h-3.5 w-3.5" />
                        </button>
                      </div>
                      <button
                        type="button"
                        onClick={() => removeImage(img.id)}
                        className="rounded p-1.5 text-ink-muted hover:text-red-600"
                        aria-label="Remove screenshot"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Source .ZIP uploader */}
          <div className="space-y-2.5 border-t border-line pt-5">
            <p className="text-sm font-semibold text-ink">Source Archive (.zip)</p>
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-line bg-canvas p-4">
              <div className="flex items-center gap-3 min-w-0">
                <FileArchive className="h-5 w-5 shrink-0 text-brand" aria-hidden="true" />
                {form.zipFile?.name ? (
                  <div className="min-w-0">
                    <p className="truncate font-mono text-xs font-medium text-ink">
                      {form.zipFile.name}
                    </p>
                    <p className="text-[11px] text-ink-muted tabular-nums">
                      {formatFileSize(form.zipFile.size)}
                    </p>
                  </div>
                ) : (
                  <p className="text-xs text-ink-muted">No .zip archive uploaded yet (max 50 MB)</p>
                )}
              </div>
              <div className="flex items-center gap-2 shrink-0">
                {form.zipFile && (
                  <button
                    type="button"
                    onClick={() => setForm((p) => ({ ...p, zipFile: null }))}
                    className="rounded-lg border border-line px-3 py-1.5 text-xs font-medium text-ink-muted hover:text-red-600"
                  >
                    Remove
                  </button>
                )}
                <button
                  type="button"
                  disabled={uploadingZip}
                  onClick={() => zipInputRef.current?.click()}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-brand bg-surface px-3 py-1.5 text-xs font-semibold text-brand hover:bg-brand-soft disabled:opacity-60"
                >
                  <Upload className="h-3.5 w-3.5" aria-hidden="true" />
                  {uploadingZip ? 'Uploading...' : form.zipFile ? 'Replace .zip' : 'Upload .zip'}
                </button>
                <input
                  ref={zipInputRef}
                  type="file"
                  accept=".zip,application/zip,application/x-zip-compressed"
                  className="hidden"
                  onChange={(e) => {
                    handleZipSelect(e.target.files?.[0]);
                    e.target.value = '';
                  }}
                />
              </div>
            </div>
          </div>

          {/* Toggles */}
          <div className="grid grid-cols-1 gap-3 border-t border-line pt-5 sm:grid-cols-3">
            <label className="flex cursor-pointer items-center justify-between gap-2 rounded-lg border border-line bg-canvas px-3.5 py-2.5 text-xs font-medium text-ink">
              <span>Published</span>
              <input
                type="checkbox"
                checked={form.isPublished}
                onChange={(e) => setForm((p) => ({ ...p, isPublished: e.target.checked }))}
                className="h-4 w-4 accent-blue-600"
              />
            </label>
            <label className="flex cursor-pointer items-center justify-between gap-2 rounded-lg border border-line bg-canvas px-3.5 py-2.5 text-xs font-medium text-ink">
              <span>Featured</span>
              <input
                type="checkbox"
                checked={form.isFeatured}
                onChange={(e) => setForm((p) => ({ ...p, isFeatured: e.target.checked }))}
                className="h-4 w-4 accent-blue-600"
              />
            </label>
            <label className="flex cursor-pointer items-center justify-between gap-2 rounded-lg border border-line bg-canvas px-3.5 py-2.5 text-xs font-medium text-ink">
              <span>Dark Mode Ready</span>
              <input
                type="checkbox"
                checked={form.supportsDarkMode}
                onChange={(e) => setForm((p) => ({ ...p, supportsDarkMode: e.target.checked }))}
                className="h-4 w-4 accent-blue-600"
              />
            </label>
          </div>

          {formError && (
            <div
              role="alert"
              className="rounded-lg border border-red-200 dark:border-red-900/60 bg-red-50 dark:bg-red-950/30 p-3 text-sm text-red-700 dark:text-red-300"
            >
              {formError}
            </div>
          )}

          <div className="flex justify-end gap-3 border-t border-line pt-4">
            <button
              type="button"
              onClick={() => setDrawerOpen(false)}
              className="rounded-lg border border-line bg-surface px-4 py-2 text-sm font-medium text-ink hover:bg-surface-alt"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving || uploadingImages || uploadingZip}
              className="rounded-lg bg-brand px-5 py-2 text-sm font-semibold text-brand-ink transition-colors hover:bg-brand-hover disabled:opacity-60"
            >
              {saving ? 'Saving...' : editingId ? 'Save Changes' : 'Create Template'}
            </button>
          </div>
        </form>
      </Drawer>

      <ConfirmDialog
        isOpen={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleDelete}
        destructive
        title="Delete template?"
        message={`Delete "${deleteTarget?.title}"? Past orders will keep their recorded product name and price snapshot.`}
        confirmLabel="Delete Template"
      />
    </div>
  );
}