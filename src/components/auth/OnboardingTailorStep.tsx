import React, { useMemo, useState } from 'react';
import { Check, ChevronDown, RotateCcw } from 'lucide-react';
import type { BusinessCategory, SupportedLanguage } from '../../types/index';
import {
  getConfigurableModulesForCategory,
} from '../../utils/categoryCapabilities';
import {
  CATEGORY_TAILORING_QUESTIONS,
  type LocationSetupMode,
  type OnboardingModulePlan,
  type WebsiteSetupMode,
  type WorkspaceTailoringAnswers,
} from '../../utils/onboardingModulePlanner';
import {
  isPhase2_5Enabled,
  isTasksModuleEnabled,
  isWebsitesModuleEnabled,
} from '../../config/featureFlags';

export interface OnboardingTailorStepProps {
  category: BusinessCategory;
  answers: WorkspaceTailoringAnswers;
  plan: OnboardingModulePlan;
  language: SupportedLanguage;
  onChangeAnswers: (next: WorkspaceTailoringAnswers) => void;
  onResetRecommended: () => void;
}

const ChoiceRow: React.FC<{
  selected: boolean;
  label: string;
  description?: string;
  onClick: () => void;
  isAr: boolean;
  testId?: string;
}> = ({ selected, label, description, onClick, isAr, testId }) => (
  <button
    type="button"
    data-no-liquid="true"
    data-testid={testId}
    aria-pressed={selected}
    onClick={onClick}
    className={`w-full min-h-[44px] py-2.5 flex items-start gap-3 text-start rounded-[10px] px-2 -mx-2 transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-[var(--onb-ink)] focus-visible:outline-offset-2 ${
      selected
        ? 'bg-[rgba(20,17,15,0.045)]'
        : 'hover:bg-[rgba(20,17,15,0.025)]'
    }`}
  >
    <span
      aria-hidden="true"
      className={`mt-[3px] w-[18px] h-[18px] rounded-full shrink-0 inline-flex items-center justify-center border transition-colors ${
        selected
          ? 'bg-[var(--onb-ink)] border-[var(--onb-ink)] text-white'
          : 'border-[rgba(20,17,15,0.26)] bg-transparent text-transparent'
      }`}
    >
      <Check size={11} strokeWidth={2.75} />
    </span>
    <span className="flex flex-col gap-0.5 min-w-0">
      <span
        className={`text-[15px] leading-[21px] ${
          isAr ? 'tracking-normal' : 'tracking-[-0.01em]'
        } ${selected ? 'font-semibold text-[var(--onb-ink)]' : 'font-normal text-[var(--onb-ink)]'}`}
      >
        {label}
      </span>
      {description && (
        <span className="text-[13px] leading-[19px] font-normal text-[var(--onb-ink-muted)]">
          {description}
        </span>
      )}
    </span>
  </button>
);

export const OnboardingTailorStep: React.FC<OnboardingTailorStepProps> = ({
  category,
  answers,
  plan,
  language,
  onChangeAnswers,
  onResetRecommended,
}) => {
  const isAr = language === 'ar';
  const isFr = language === 'fr';
  const [showAdvanced, setShowAdvanced] = useState(false);

  const showLocationsQuestion = isPhase2_5Enabled();
  const showWebsiteQuestion = isWebsitesModuleEnabled();
  const showTasksQuestion = isTasksModuleEnabled();

  const categoryQuestions = useMemo(
    () => CATEGORY_TAILORING_QUESTIONS[category] || [],
    [category]
  );

  const configurable = useMemo(
    () => getConfigurableModulesForCategory(category),
    [category]
  );

  const enabledSet = useMemo(
    () => new Set(plan.enabledModules),
    [plan.enabledModules]
  );

  const advancedModules = useMemo(() => {
    const items: Array<{ id: string; label: string; description: string }> = [];
    for (const m of configurable.crossApp) {
      if (m.id === 'bi_reports' && !showLocationsQuestion) continue;
      if (m.id === 'website' && !showWebsiteQuestion) continue;
      if (m.id === 'tasks' && !showTasksQuestion) continue;
      items.push({
        id: m.id,
        label: m.label[language] || m.label.en,
        description: m.description[language] || m.description.en,
      });
    }
    for (const v of configurable.verticalPacks) {
      items.push({
        id: v.id,
        label: v.label[language] || v.label.en,
        description: v.description[language] || v.description.en,
      });
    }
    for (const c of configurable.channels) {
      items.push({
        id: c.id,
        label: c.label[language] || c.label.en,
        description: c.description[language] || c.description.en,
      });
    }
    return items;
  }, [configurable, language, showLocationsQuestion, showWebsiteQuestion, showTasksQuestion]);

  const setLocations = (locations: LocationSetupMode) => {
    onChangeAnswers({
      ...answers,
      locations,
      moduleOverrides: omitKey(answers.moduleOverrides, 'bi_reports'),
    });
  };

  const setHasTeam = (hasTeam: boolean) => {
    onChangeAnswers({
      ...answers,
      hasTeam,
      useTasks: hasTeam ? answers.useTasks : false,
      moduleOverrides: omitKeys(answers.moduleOverrides, ['staff', 'card_staff_badge']),
    });
  };

  const setWebsiteMode = (websiteMode: WebsiteSetupMode) => {
    onChangeAnswers({
      ...answers,
      websiteMode,
      moduleOverrides: omitKey(answers.moduleOverrides, 'website'),
    });
  };

  const setUseTasks = (useTasks: boolean) => {
    onChangeAnswers({
      ...answers,
      useTasks,
      moduleOverrides: omitKey(answers.moduleOverrides, 'tasks'),
    });
  };

  const toggleCategoryQuestion = (questionId: string) => {
    const q = categoryQuestions.find((item) => item.id === questionId);
    const currentVal =
      answers.categoryAnswers[questionId] !== undefined
        ? answers.categoryAnswers[questionId]
        : Boolean(q?.defaultValue);
    const nextOverrides = { ...answers.moduleOverrides };
    for (const id of [...(q?.enableWhenTrue || []), ...(q?.disableWhenFalse || [])]) {
      delete nextOverrides[id];
    }
    onChangeAnswers({
      ...answers,
      categoryAnswers: {
        ...answers.categoryAnswers,
        [questionId]: !currentVal,
      },
      moduleOverrides: nextOverrides,
    });
  };

  const toggleAdvancedModule = (moduleId: string) => {
    const isCurrentlyOn = enabledSet.has(moduleId);
    onChangeAnswers({
      ...answers,
      moduleOverrides: {
        ...answers.moduleOverrides,
        [moduleId]: !isCurrentlyOn,
      },
    });
  };

  const hasCustomOverrides = Object.keys(answers.moduleOverrides || {}).length > 0;

  return (
    <div
      data-testid="onb-tailor-step"
      className="w-full grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_248px] gap-10 lg:gap-12 items-start"
    >
      {/* Left: Plain-language operational questions (borderless monochrome rhythm) */}
      <div className="flex flex-col gap-9">
        {/* Universal Question 1: Locations */}
        {showLocationsQuestion && (
          <section className="flex flex-col gap-2.5">
            <h2 className="text-[14px] leading-[20px] font-semibold tracking-[-0.01em] text-[var(--onb-ink)]">
              {isAr
                ? 'كم فرعاً أو موقعاً تدير؟'
                : isFr
                ? 'Combien de sites ou d’agences gérez-vous ?'
                : 'How many locations do you manage?'}
            </h2>
            <div className="flex flex-col gap-1">
              <ChoiceRow
                isAr={isAr}
                testId="onb-tailor-loc-single"
                selected={answers.locations === 'single'}
                label={
                  isAr
                    ? 'موقع واحد فقط'
                    : isFr
                    ? 'Un seul site'
                    : 'One location'
                }
                description={
                  isAr
                    ? 'يُخفي لوحة تقارير الفروع المتعددة لإبقاء الواجهة بسيطة.'
                    : isFr
                    ? 'Masque les rapports multi-agences pour garder l’interface épurée.'
                    : 'Hides multi-branch reports to keep your menu focused.'
                }
                onClick={() => setLocations('single')}
              />
              <ChoiceRow
                isAr={isAr}
                testId="onb-tailor-loc-multi"
                selected={answers.locations === 'multi'}
                label={
                  isAr
                    ? 'عدة فروع أو مواقع'
                    : isFr
                    ? 'Plusieurs sites ou agences'
                    : 'Multiple branches'
                }
                description={
                  isAr
                    ? 'يُفعّل التقارير المجمعة ومقارنة الأداء عبر الفروع.'
                    : isFr
                    ? 'Active la consolidation et la comparaison entre vos agences.'
                    : 'Unlocks cross-branch reporting and consolidated KPIs.'
                }
                onClick={() => setLocations('multi')}
              />
            </div>
          </section>
        )}

        {/* Universal Question 2: Team */}
        <section className="flex flex-col gap-2.5">
          <h2 className="text-[14px] leading-[20px] font-semibold tracking-[-0.01em] text-[var(--onb-ink)]">
            {isAr
              ? 'هل تعمل بمفردك أم مع فريق؟'
              : isFr
              ? 'Travaillez-vous seul ou en équipe ?'
              : 'Who will use this workspace?'}
          </h2>
          <div className="flex flex-col gap-1">
            <ChoiceRow
              isAr={isAr}
              testId="onb-tailor-team-solo"
              selected={!answers.hasTeam}
              label={
                isAr ? 'أنا فقط' : isFr ? 'Moi uniquement' : 'Just me'
              }
              description={
                isAr
                  ? 'يُخفي شاشة الفريق والبطاقات المهنية حتى تضيف موظفين.'
                  : isFr
                  ? 'Masque l’écran Équipe et les badges tant que vous êtes seul.'
                  : 'Hides Team management and staff badges until you invite someone.'
              }
              onClick={() => setHasTeam(false)}
            />
            <ChoiceRow
              isAr={isAr}
              testId="onb-tailor-team-yes"
              selected={answers.hasTeam}
              label={
                isAr
                  ? 'أعمل مع فريق'
                  : isFr
                  ? 'Je travaille avec une équipe'
                  : 'I work with a team'
              }
              description={
                isAr
                  ? 'يُفعّل إدارة الموظفين والحضور والصلاحيات.'
                  : isFr
                  ? 'Active la gestion d’équipe, les présences et les rôles.'
                  : 'Unlocks Team directory, attendance, and role permissions.'
              }
              onClick={() => setHasTeam(true)}
            />
          </div>
        </section>

        {/* Universal Question 3: Website */}
        {showWebsiteQuestion && (
          <section className="flex flex-col gap-2.5">
            <h2 className="text-[14px] leading-[20px] font-semibold tracking-[-0.01em] text-[var(--onb-ink)]">
              {isAr
                ? 'هل تحتاج إلى موقع إلكتروني أو صفحة حجز؟'
                : isFr
                ? 'Avez-vous besoin d’un site web intégré ?'
                : 'Do you need a built-in website or booking page?'}
            </h2>
            <div className="flex flex-col gap-1">
              <ChoiceRow
                isAr={isAr}
                testId="onb-tailor-web-build"
                selected={answers.websiteMode === 'build'}
                label={
                  isAr
                    ? 'نعم، أريد إنشاء واحد في أتريوم'
                    : isFr
                    ? 'Oui, créer mon site sur Atrium'
                    : 'Yes, build one in Atrium'
                }
                description={
                  isAr
                    ? 'يُفعّل استوديو الموقع وصندوق استقبال الطلبات.'
                    : isFr
                    ? 'Active le studio vitrine et la boîte de réception des demandes.'
                    : 'Unlocks the Website studio and customer lead inbox.'
                }
                onClick={() => setWebsiteMode('build')}
              />
              <ChoiceRow
                isAr={isAr}
                testId="onb-tailor-web-have"
                selected={answers.websiteMode === 'have_one'}
                label={
                  isAr
                    ? 'لدي موقع إلكتروني بالفعل'
                    : isFr
                    ? 'J’ai déjà un site web'
                    : 'I already have a website'
                }
                onClick={() => setWebsiteMode('have_one')}
              />
              <ChoiceRow
                isAr={isAr}
                testId="onb-tailor-web-none"
                selected={answers.websiteMode === 'not_needed'}
                label={
                  isAr
                    ? 'لا أحتاجه حالياً'
                    : isFr
                    ? 'Pas besoin pour le moment'
                    : 'Not needed right now'
                }
                onClick={() => setWebsiteMode('not_needed')}
              />
            </div>
          </section>
        )}

        {/* Universal Question 4: Tasks */}
        {showTasksQuestion && (
          <section className="flex flex-col gap-2.5">
            <h2 className="text-[14px] leading-[20px] font-semibold tracking-[-0.01em] text-[var(--onb-ink)]">
              {isAr
                ? 'تنظيم المهام اليومية'
                : isFr
                ? 'Suivi des tâches quotidiennes'
                : 'Daily tasks & checklists'}
            </h2>
            <ChoiceRow
              isAr={isAr}
              testId="onb-tailor-tasks-toggle"
              selected={answers.useTasks}
              label={
                isAr
                  ? 'تفعيل شاشة المهام والروتين اليومي'
                  : isFr
                  ? 'Activer l’écran Tâches & routines'
                  : 'Keep Tasks & routines in my menu'
              }
              description={
                isAr
                  ? 'قوائم متابعة يومية وتكليفات للفريق.'
                  : isFr
                  ? 'Listes de contrôle quotidiennes et suivi opérationnel.'
                  : 'Shared checklists, SOP routines, and daily follow-ups.'
              }
              onClick={() => setUseTasks(!answers.useTasks)}
            />
          </section>
        )}

        {/* Category-Specific Operational Questions */}
        {categoryQuestions.length > 0 && (
          <section className="flex flex-col gap-2.5">
            <h2 className="text-[14px] leading-[20px] font-semibold tracking-[-0.01em] text-[var(--onb-ink)]">
              {isAr
                ? 'تفاصيل نشاطك اليومي'
                : isFr
                ? 'Selon votre fonctionnement'
                : 'How you operate'}
            </h2>
            <div className="flex flex-col gap-1">
              {categoryQuestions.map((q) => {
                const checked =
                  answers.categoryAnswers[q.id] !== undefined
                    ? answers.categoryAnswers[q.id]
                    : q.defaultValue;
                return (
                  <ChoiceRow
                    key={q.id}
                    isAr={isAr}
                    testId={`onb-tailor-q-${q.id}`}
                    selected={checked}
                    label={q.label[language] || q.label.en}
                    description={q.hint[language] || q.hint.en}
                    onClick={() => toggleCategoryQuestion(q.id)}
                  />
                );
              })}
            </div>
          </section>
        )}

        {/* Quiet Escape Hatches: Reset + Fine-tune all eligible modules */}
        <div className="flex flex-col gap-4 pt-1">
          <div className="flex flex-wrap items-center gap-4">
            <button
              type="button"
              data-no-liquid="true"
              data-testid="onb-tailor-advanced-toggle"
              onClick={() => setShowAdvanced((v) => !v)}
              className="inline-flex items-center gap-1.5 text-[14px] font-medium text-[var(--onb-ink-muted)] hover:text-[var(--onb-ink)] transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-[var(--onb-ink)] focus-visible:outline-offset-2 rounded"
            >
              <span>
                {isAr
                  ? 'تخصيص الوحدات يدوياً'
                  : isFr
                  ? 'Personnaliser les modules'
                  : 'Fine-tune individual modules'}
              </span>
              <ChevronDown
                size={15}
                strokeWidth={1.8}
                aria-hidden="true"
                className={`transition-transform duration-150 ${showAdvanced ? 'rotate-180' : ''}`}
              />
            </button>

            {hasCustomOverrides && (
              <button
                type="button"
                data-no-liquid="true"
                onClick={onResetRecommended}
                className="inline-flex items-center gap-1.5 text-[13px] font-medium text-[var(--onb-ink-muted)] hover:text-[var(--onb-ink)] transition-colors cursor-pointer"
              >
                <RotateCcw size={13} strokeWidth={1.8} aria-hidden="true" />
                <span>
                  {isAr
                    ? 'استعادة المقترح'
                    : isFr
                    ? 'Utiliser la configuration recommandée'
                    : 'Use recommended'}
                </span>
              </button>
            )}
          </div>

          {showAdvanced && (
            <div
              data-testid="onb-tailor-advanced-list"
              className="flex flex-col gap-1.5 pt-1"
            >
              {advancedModules.map((mod) => (
                <ChoiceRow
                  key={mod.id}
                  isAr={isAr}
                  selected={enabledSet.has(mod.id)}
                  label={mod.label}
                  description={mod.description}
                  onClick={() => toggleAdvancedModule(mod.id)}
                />
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Right: Live Borderless Workspace Preview */}
      <aside
        aria-live="polite"
        data-testid="onb-tailor-preview"
        className="lg:sticky lg:top-8 flex flex-col gap-7"
      >
        <div className="flex flex-col gap-3">
          <div className="flex items-baseline gap-2">
            <h3 className="text-[13px] leading-[18px] font-semibold text-[var(--onb-ink)]">
              {isAr
                ? 'في مساحة عملك'
                : isFr
                ? 'Dans votre espace'
                : 'In your workspace'}
            </h3>
            <span className="text-[13px] leading-[18px] tabular-nums text-[var(--onb-ink-muted)]">
              {plan.activeScreens.length + 1}
            </span>
          </div>

          <ul className="flex flex-col gap-2">
            <li className="flex items-center gap-2.5 text-[14px] leading-[20px] font-medium text-[var(--onb-ink)]">
              <Check size={14} strokeWidth={2.2} aria-hidden="true" className="shrink-0" />
              <span>{isAr ? 'الرئيسية' : isFr ? 'Accueil' : 'Home'}</span>
            </li>
            {plan.activeScreens.map((screen) => (
              <li
                key={screen.id}
                className="flex items-center gap-2.5 text-[14px] leading-[20px] font-medium text-[var(--onb-ink)]"
              >
                <Check size={14} strokeWidth={2.2} aria-hidden="true" className="shrink-0" />
                <span>{screen.label[language] || screen.label.en}</span>
              </li>
            ))}
          </ul>
        </div>

        {plan.hiddenScreens.length > 0 && (
          <div className="flex flex-col gap-2.5">
            <h3 className="text-[13px] leading-[18px] font-semibold text-[var(--onb-ink-muted)]">
              {isAr
                ? 'مخفية حالياً'
                : isFr
                ? 'Masqué pour l’instant'
                : 'Hidden for now'}
            </h3>
            <ul className="flex flex-col gap-1.5">
              {plan.hiddenScreens.map((screen) => (
                <li
                  key={screen.id}
                  className="text-[14px] leading-[20px] font-normal text-[var(--onb-ink-muted)]"
                >
                  {screen.label[language] || screen.label.en}
                </li>
              ))}
            </ul>
          </div>
        )}

        <p className="text-[13px] leading-[19px] text-[var(--onb-ink-muted)]">
          {isAr
            ? 'يمكنك تفعيل أو إخفاء أي ميزة لاحقاً من الإعدادات ← الوحدات.'
            : isFr
            ? 'Modifiable à tout moment dans Paramètres → Modules.'
            : 'Change any of these anytime in Settings → Modules.'}
        </p>
      </aside>
    </div>
  );
};

function omitKey(obj: Record<string, boolean>, key: string): Record<string, boolean> {
  if (!(key in obj)) return obj;
  const next = { ...obj };
  delete next[key];
  return next;
}

function omitKeys(obj: Record<string, boolean>, keys: string[]): Record<string, boolean> {
  const next = { ...obj };
  let changed = false;
  for (const key of keys) {
    if (key in next) {
      delete next[key];
      changed = true;
    }
  }
  return changed ? next : obj;
}
