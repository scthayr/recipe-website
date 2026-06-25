import { useState, useRef, useEffect, useCallback } from "react";
import { motion, AnimatePresence } from "framer-motion";
import "./App.css";

interface Recipe {
  idMeal: string;
  strMeal: string;
  strMealThumb: string;
  strCategory?: string;
  strArea?: string;
}

interface RecipeDetail extends Recipe {
  strInstructions: string;
  strYoutube: string;
  strTags: string | null;
  [key: string]: string | null | undefined;
}

interface Toast {
  id: number;
  message: string;
  type: "success" | "info" | "remove";
}

interface Notification {
  id: number;
  type: "favorite" | "suggestion" | "streak" | "search" | "tip";
  title: string;
  body: string;
  time: string;
  read: boolean;
  icon: string;
}

type Page = "home" | "recipes" | "favorites";

const USER = {
  name: "Thaina Cavalcanti",
  handle: "@thainacavalcanti",
  notifications: 3,
  joinedYear: 2026,
  streak: 7,
  recipesExplored: 43,
  plan: "Free",
  bio: "Food lover, home cook, and recipe explorer. 🍽️",
};

const CATEGORY_ICONS: Record<string, string> = {
  Beef: "🥩", Chicken: "🍗", Seafood: "🦐", Vegetarian: "🥗",
  Pasta: "🍝", Dessert: "🍰", Breakfast: "🍳", Lamb: "🍖",
  Pork: "🥓", Side: "🥙", Starter: "🥚", Vegan: "🌱",
  Miscellaneous: "🍲",
};

function getCookTime(id: string): string {
  const n = parseInt(id.slice(-3), 10);
  return [15, 20, 25, 30, 35, 40, 45, 50, 60][n % 9] + " min";
}

function getCookTimeSeconds(id: string): number {
  const n = parseInt(id.slice(-3), 10);
  const mins = [15, 20, 25, 30, 35, 40, 45, 50, 60][n % 9];
  return mins * 60;
}

function getRating(id: string): string {
  const n = parseInt(id.slice(-2), 10);
  return (4.3 + (n % 8) * 0.1).toFixed(1);
}

function getIngredients(meal: RecipeDetail): { name: string; measure: string }[] {
  const result = [];
  for (let i = 1; i <= 20; i++) {
    const name = meal[`strIngredient${i}`];
    const measure = meal[`strMeasure${i}`];
    if (name && name.trim()) result.push({ name: name.trim(), measure: (measure ?? "").trim() });
  }
  return result;
}

function getPreviewIngredients(meal: Recipe & Partial<RecipeDetail>): string[] {
  const result: string[] = [];
  for (let i = 1; i <= 5; i++) {
    const name = (meal as RecipeDetail)[`strIngredient${i}`];
    if (name && name.trim()) result.push(name.trim());
  }
  return result;
}

function getTrend(id: string): "Trending" | "New" | null {
  const n = parseInt(id.replace(/\D/g, "").slice(-2), 10);
  if (n % 5 >= 2) return null;
  return n % 2 === 0 ? "Trending" : "New";
}

// #13 Better page transitions
const pageVariants = {
  hidden: { opacity: 0, y: 20, filter: "blur(4px)" },
  visible: { opacity: 1, y: 0, filter: "blur(0px)", transition: { duration: 0.45, ease: [0.16, 1, 0.3, 1] as [number, number, number, number] } },
  exit: { opacity: 0, y: -12, filter: "blur(2px)", transition: { duration: 0.25 } },
};

const modalVariants = {
  hidden: { opacity: 0, scale: 0.94, y: 20 },
  visible: { opacity: 1, scale: 1, y: 0, transition: { duration: 0.35, ease: [0.16, 1, 0.3, 1] as [number, number, number, number] } },
  exit: { opacity: 0, scale: 0.96, y: 10, transition: { duration: 0.2 } },
};

// #4 Stagger container variants
const gridVariants = {
  hidden: {},
  visible: { transition: { staggerChildren: 0.07 } },
};

const cardVariants = {
  hidden: { opacity: 0, y: 32 },
  visible: { opacity: 1, y: 0, transition: { duration: 0.45, ease: [0.16, 1, 0.3, 1] as [number, number, number, number] } },
};

function SkeletonCard() {
  return (
    <div className="card skeleton-card">
      <div className="skeleton skeleton-img" />
      <div className="card-body">
        <div className="skeleton skeleton-title" />
        <div className="skeleton skeleton-meta" />
      </div>
    </div>
  );
}

function ModalSkeleton() {
  return (
    <div className="modal-skeleton">
      <div className="skeleton modal-sk-hero" />
      <div className="modal-sk-body">
        <div className="skeleton modal-sk-title" />
        <div className="skeleton modal-sk-line" />
        <div className="skeleton modal-sk-line modal-sk-line--short" />
        <div className="modal-sk-grid">
          {Array.from({ length: 6 }).map((_, i) => (
            <div key={i} className="skeleton modal-sk-chip" />
          ))}
        </div>
        <div className="skeleton modal-sk-line" />
        <div className="skeleton modal-sk-line" />
        <div className="skeleton modal-sk-line modal-sk-line--short" />
      </div>
    </div>
  );
}

function ToastItem({ toast, onRemove }: { toast: Toast; onRemove: (id: number) => void }) {
  useEffect(() => {
    const t = setTimeout(() => onRemove(toast.id), 3200);
    return () => clearTimeout(t);
  }, [toast.id, onRemove]);

  return (
    <motion.div
      className={`toast toast--${toast.type}`}
      initial={{ opacity: 0, x: 60, scale: 0.9 }}
      animate={{ opacity: 1, x: 0, scale: 1 }}
      exit={{ opacity: 0, x: 60, scale: 0.9 }}
      transition={{ type: "spring", stiffness: 400, damping: 28 }}
      onClick={() => onRemove(toast.id)}
    >
      {toast.message}
    </motion.div>
  );
}


export default function App() {
  const [search, setSearch] = useState("");
  const [lastSearch, setLastSearch] = useState("");
  const [recipes, setRecipes] = useState<Recipe[]>([]);
  const [page, setPage] = useState<Page>("home");
  const [dark, setDark] = useState(false);
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [categoryFilter, setCategoryFilter] = useState<string>("all");
  const [favorites, setFavorites] = useState<Recipe[]>([]);
  const [modal, setModal] = useState<RecipeDetail | null>(null);
  const [modalLoading, setModalLoading] = useState(false);
  const [heroLoaded, setHeroLoaded] = useState(false);
  const [heroIndex, setHeroIndex] = useState(0);
  const [heroImages, setHeroImages] = useState<{ src: string; label: string }[]>([]);
  const [toasts, setToasts] = useState<Toast[]>([]);
  const [profileOpen, setProfileOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [notifEnabled, setNotifEnabled] = useState(true);
  const [autoSearch, setAutoSearch] = useState(true);
  const [compactCards, setCompactCards] = useState(false);
  const [notifications, setNotifications] = useState<Notification[]>([
    { id: 1, type: "streak", icon: "", title: "7-day streak!", body: "You've been cooking for 7 days in a row. Keep it up!", time: "Just now", read: false },
    { id: 2, type: "suggestion", icon: "", title: "Try something new", body: "Based on your searches, you might love Pad Thai.", time: "2h ago", read: false },
    { id: 3, type: "favorite", icon: "", title: "Favorites milestone", body: "You saved your first recipe! Check your collection.", time: "5h ago", read: false },
    { id: 4, type: "tip", icon: "", title: "Pro tip", body: "Use the category filter to narrow down results faster.", time: "1d ago", read: true },
    { id: 5, type: "search", icon: "", title: "Popular right now", body: "Chicken recipes are trending today — 2.3k searches.", time: "2d ago", read: true },
  ]);

  // #2 Autocomplete suggestions
  const [suggestions, setSuggestions] = useState<string[]>([]);
  const [showSuggestions, setShowSuggestions] = useState(false);
  const suggestDebounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const suggestionRef = useRef<HTMLDivElement>(null);

  // #9 Search history
  const [searchHistory, setSearchHistory] = useState<string[]>([]);

  // #10 Recommended recipes
  const [recommendedRecipes, setRecommendedRecipes] = useState<Recipe[]>([]);

  // Home content sections
  const [trendingRecipes, setTrendingRecipes] = useState<Recipe[]>([]);
  const [cuisineRecipes, setCuisineRecipes] = useState<{ cuisine: string; recipe: Recipe }[]>([]);

  // #12 Confetti
  const [confettiBurst, setConfettiBurst] = useState<{ x: number; y: number } | null>(null);

  // #5 Step mode (per modal open)
  const [stepMode, setStepMode] = useState(false);
  const [currentStep, setCurrentStep] = useState(0);

  // #6 Timer
  const [timerSeconds, setTimerSeconds] = useState(0);
  const [timerRunning, setTimerRunning] = useState(false);
  const [timerStarted, setTimerStarted] = useState(false);

  const toastIdRef = useRef(0);
  const dropdownRef = useRef<HTMLDivElement>(null);
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Load favorites from PostgreSQL on mount
  useEffect(() => {
    fetch("http://localhost:3001/api/favorites")
      .then((r) => r.json())
      .then((rows) =>
        setFavorites(
          rows.map((r: { meal_id: string; meal_name: string; meal_thumb: string; category: string; area: string }) => ({
            idMeal: r.meal_id,
            strMeal: r.meal_name,
            strMealThumb: r.meal_thumb,
            strCategory: r.category,
            strArea: r.area,
          }))
        )
      )
      .catch(() => {});

    // Fetch featured meals for hero slideshow
    const searches = ["chicken", "pasta", "sushi", "beef", "salad"];
    Promise.all(
      searches.map(q =>
        fetch(`https://www.themealdb.com/api/json/v1/1/search.php?s=${q}`)
          .then(r => r.json())
          .then(d => d.meals?.[0])
      )
    ).then(meals => {
      const imgs = meals
        .filter(Boolean)
        .map((m: { strMealThumb: string; strMeal: string }) => ({ src: m.strMealThumb, label: m.strMeal }));
      if (imgs.length) setHeroImages(imgs);
    }).catch(() => {});

    // Fetch trending recipes (popular searches)
    const trendingTerms = ["seafood", "dessert", "lamb", "breakfast"];
    Promise.all(
      trendingTerms.map(q =>
        fetch(`https://www.themealdb.com/api/json/v1/1/search.php?s=${q}`)
          .then(r => r.json())
          .then(d => d.meals?.slice(0, 2) ?? [])
      )
    ).then(results => {
      const all: Recipe[] = results.flat().filter(Boolean);
      setTrendingRecipes(all.slice(0, 6));
    }).catch(() => {});

    // Fetch one recipe per cuisine
    const cuisines = [
      { cuisine: "Italian", term: "pasta" },
      { cuisine: "Thai", term: "thai" },
      { cuisine: "Japanese", term: "sushi" },
      { cuisine: "Mexican", term: "taco" },
      { cuisine: "Indian", term: "curry" },
      { cuisine: "French", term: "crepe" },
    ];
    Promise.all(
      cuisines.map(({ cuisine, term }) =>
        fetch(`https://www.themealdb.com/api/json/v1/1/search.php?s=${term}`)
          .then(r => r.json())
          .then(d => d.meals?.[0] ? { cuisine, recipe: d.meals[0] } : null)
      )
    ).then(results => {
      setCuisineRecipes(results.filter(Boolean) as { cuisine: string; recipe: Recipe }[]);
    }).catch(() => {});

    // #9 Fetch search history
    fetch("http://localhost:3001/api/search-history")
      .then(r => r.json())
      .then((rows: { query: string }[]) => {
        const unique: string[] = [];
        for (const row of rows) {
          if (!unique.includes(row.query)) unique.push(row.query);
          if (unique.length >= 5) break;
        }
        setSearchHistory(unique);
        // #10 Recommended: fetch recipes for most recent search
        if (unique.length > 0) {
          fetch(`https://www.themealdb.com/api/json/v1/1/search.php?s=${unique[0]}`)
            .then(r => r.json())
            .then(d => {
              if (d.meals) setRecommendedRecipes(d.meals.slice(0, 4));
            })
            .catch(() => {});
        }
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target as Node))
        setDropdownOpen(false);
      if (suggestionRef.current && !suggestionRef.current.contains(e.target as Node))
        setShowSuggestions(false);
    };
    document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, []);

  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setModal(null);
        setShowSuggestions(false);
      }
    };
    document.addEventListener("keydown", handler);
    return () => document.removeEventListener("keydown", handler);
  }, []);

  // #1 Hero slideshow timer
  useEffect(() => {
    if (heroImages.length === 0) return;
    setHeroIndex(0);
    const timer = setInterval(() => setHeroIndex(i => (i + 1) % heroImages.length), 4000);
    return () => clearInterval(timer);
  }, [heroImages]);

  // #6 Cooking timer effect
  useEffect(() => {
    if (!timerRunning) return;
    const interval = setInterval(() => {
      setTimerSeconds(s => {
        if (s <= 0) {
          setTimerRunning(false);
          return 0;
        }
        return s - 1;
      });
    }, 1000);
    return () => clearInterval(interval);
  }, [timerRunning]);

  // Reset step mode and timer when modal changes
  useEffect(() => {
    if (modal?.idMeal) {
      setStepMode(false);
      setCurrentStep(0);
      setTimerSeconds(getCookTimeSeconds(modal.idMeal));
      setTimerRunning(false);
      setTimerStarted(false);
    }
  }, [modal?.idMeal]);

  // #12 Auto-clear confetti after 800ms
  useEffect(() => {
    if (confettiBurst) {
      const t = setTimeout(() => setConfettiBurst(null), 800);
      return () => clearTimeout(t);
    }
  }, [confettiBurst]);

  const addToast = useCallback((message: string, type: Toast["type"] = "success") => {
    const id = ++toastIdRef.current;
    setToasts((prev) => [...prev, { id, message, type }]);
  }, []);

  const removeToast = useCallback((id: number) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const searchRecipes = async (query: string) => {
    const q = query.trim();
    if (!q) return;
    setSearch(q);
    setLastSearch(q);
    setLoading(true);
    setPage("recipes");
    setCategoryFilter("all");
    setShowSuggestions(false);
    try {
      const res = await fetch(`https://www.themealdb.com/api/json/v1/1/search.php?s=${q}`);
      const data = await res.json();
      const meals = data.meals ?? [];
      setRecipes(meals);
      if (meals.length >= 3) {
        setHeroImages(meals.slice(0, 6).map((m: Recipe) => ({ src: m.strMealThumb, label: m.strMeal })));
        setHeroIndex(0);
      }
      // Save to PostgreSQL search history
      fetch("http://localhost:3001/api/search-history", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ query: q, results_count: meals.length }),
      }).catch(() => {});
    } catch {
      setRecipes([]);
    } finally {
      setLoading(false);
    }
  };

  const handleSearchChange = (value: string) => {
    setSearch(value);
    // #2 Autocomplete debounced fetch
    if (suggestDebounceRef.current) clearTimeout(suggestDebounceRef.current);
    if (value.trim().length >= 2) {
      suggestDebounceRef.current = setTimeout(async () => {
        try {
          const res = await fetch(`https://www.themealdb.com/api/json/v1/1/search.php?s=${value.trim()}`);
          const data = await res.json();
          const names = (data.meals ?? []).slice(0, 5).map((m: Recipe) => m.strMeal);
          setSuggestions(names);
          setShowSuggestions(names.length > 0);
        } catch {
          setSuggestions([]);
          setShowSuggestions(false);
        }
      }, 300);
    } else {
      setSuggestions([]);
      setShowSuggestions(false);
    }

    if (debounceRef.current) clearTimeout(debounceRef.current);
    if (value.trim().length >= 3) {
      debounceRef.current = setTimeout(() => searchRecipes(value), 420);
    }
  };

  const openRecipe = async (id: string) => {
    setModalLoading(true);
    setModal({} as RecipeDetail);
    try {
      const res = await fetch(`https://www.themealdb.com/api/json/v1/1/lookup.php?i=${id}`);
      const data = await res.json();
      setModal(data.meals?.[0] ?? null);
    } catch {
      setModal(null);
    } finally {
      setModalLoading(false);
    }
  };

  const toggleFavorite = async (recipe: Recipe, event?: React.MouseEvent) => {
    const exists = favorites.some((f) => f.idMeal === recipe.idMeal);
    if (exists) {
      await fetch(`http://localhost:3001/api/favorites/${recipe.idMeal}`, { method: "DELETE" });
      setFavorites((prev) => prev.filter((f) => f.idMeal !== recipe.idMeal));
      addToast("Removed from favorites", "remove");
    } else {
      // #12 Confetti on add
      if (event) {
        setConfettiBurst({ x: event.clientX, y: event.clientY });
      }
      await fetch("http://localhost:3001/api/favorites", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          meal_id: recipe.idMeal,
          meal_name: recipe.strMeal,
          meal_thumb: recipe.strMealThumb,
          category: recipe.strCategory,
          area: recipe.strArea,
        }),
      });
      setFavorites((prev) => [...prev, recipe]);
      addToast(`❤️ "${recipe.strMeal}" saved!`, "success");
    }
  };

  const isFavorited = (id: string) => favorites.some((f) => f.idMeal === id);

  const categories = ["all", ...Array.from(new Set(recipes.map((r) => r.strCategory).filter(Boolean) as string[]))];
  const filteredRecipes = categoryFilter === "all" ? recipes : recipes.filter((r) => r.strCategory === categoryFilter);

  // Timer format
  const formatTimer = (s: number) => {
    const m = Math.floor(s / 60);
    const sec = s % 60;
    return `${String(m).padStart(2, "0")}:${String(sec).padStart(2, "0")}`;
  };

  // #7 Share function
  const handleShare = async () => {
    if (!modal?.idMeal) return;
    const url = window.location.href + "?recipe=" + modal.idMeal;
    if (navigator.share) {
      try {
        await navigator.share({ title: modal.strMeal ?? "", url });
      } catch {
        // user cancelled
      }
    } else {
      try {
        await navigator.clipboard.writeText(url);
        addToast("Link copied!", "info");
      } catch {
        addToast("Could not copy link", "remove");
      }
    }
  };

  const RecipeCard = ({ recipe, index }: { recipe: Recipe; index: number }) => {
    const [hovered, setHovered] = useState(false);
    const previewIngredients = getPreviewIngredients(recipe as Recipe & Partial<RecipeDetail>);
    const trend = getTrend(recipe.idMeal);

    return (
      <motion.div
        className="card"
        variants={cardVariants}
        whileHover={{ y: -8, scale: 1.02, transition: { type: "spring", stiffness: 320, damping: 22 } }}
        onHoverStart={() => setHovered(true)}
        onHoverEnd={() => setHovered(false)}
        onClick={() => openRecipe(recipe.idMeal)}
        style={{ cursor: "pointer" }}
        data-index={index}
      >
        <div className="card-img-wrap">
          <img src={recipe.strMealThumb || undefined} alt={recipe.strMeal} />

          {/* #3 Trend badge */}
          {trend && (
            <span className={`trend-badge trend-badge--${trend === "Trending" ? "orange" : "green"}`}>
              {trend === "Trending" ? "🔥 Trending" : "✨ New"}
            </span>
          )}

          <AnimatePresence>
            {hovered && (
              <motion.div
                className="card-ingredients-overlay"
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: 10 }}
                transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
              >
                <span className="card-overlay-label">Ingredients preview</span>
                <div className="card-ingredient-chips">
                  {previewIngredients.map((ing) => (
                    <span key={ing} className="card-ingredient-chip">{ing}</span>
                  ))}
                  <span className="card-ingredient-chip card-ingredient-chip--more">
                    +more
                  </span>
                </div>
                <span className="view-btn">View full recipe →</span>
              </motion.div>
            )}
          </AnimatePresence>

          <motion.button
            className={`fav-btn ${isFavorited(recipe.idMeal) ? "fav-btn--active" : ""}`}
            onClick={(e) => { e.stopPropagation(); toggleFavorite(recipe, e); }}
            aria-label={isFavorited(recipe.idMeal) ? "Remove from favorites" : "Save to favorites"}
            whileTap={{ scale: 1.5 }}
            animate={isFavorited(recipe.idMeal) ? { scale: [1, 1.35, 0.9, 1.1, 1] } : { scale: 1 }}
            transition={{ type: "spring", stiffness: 500, damping: 18 }}
          >
            <svg width="15" height="15" viewBox="0 0 24 24" fill={isFavorited(recipe.idMeal) ? "currentColor" : "none"} stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z"/>
            </svg>
          </motion.button>
        </div>
        <div className="card-body">
          <h3>{recipe.strMeal}</h3>
          {recipe.strCategory && <span className="card-tag">{recipe.strCategory}</span>}
          <div className="card-meta">
            <span className="card-meta-item">
              <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/></svg>
              {getCookTime(recipe.idMeal)}
            </span>
            <span className="card-meta-item card-meta-item--star">
              <svg width="11" height="11" viewBox="0 0 24 24" fill="currentColor" stroke="none"><polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"/></svg>
              {getRating(recipe.idMeal)}
            </span>
            {recipe.strArea && (
              <span className="card-meta-item">
                <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z"/><circle cx="12" cy="10" r="3"/></svg>
                {recipe.strArea}
              </span>
            )}
          </div>
        </div>
      </motion.div>
    );
  };

  // Mini card for recommended row
  const RecommendedCard = ({ recipe }: { recipe: Recipe }) => (
    <div className="recommended-card" onClick={() => openRecipe(recipe.idMeal)}>
      <div className="recommended-card-img-wrap">
        <img src={recipe.strMealThumb || undefined} alt={recipe.strMeal} />
        <div className="recommended-card-img-overlay" />
        {recipe.strCategory && <span className="recommended-card-cat-badge">{recipe.strCategory}</span>}
      </div>
      <div className="recommended-card-body">
        <span className="recommended-card-title">{recipe.strMeal}</span>
        <span className="recommended-card-time">⏱ {getCookTime(recipe.idMeal)}</span>
      </div>
    </div>
  );

  const renderContent = () => {
    if (page === "home") {
      return (
        <motion.section className="hero" key="home" variants={pageVariants} initial="hidden" animate="visible" exit="exit">
          <motion.div
            className="hero-img-wrap"
            initial={{ opacity: 0, y: 30, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            transition={{ delay: 0.1, duration: 0.6, ease: [0.16, 1, 0.3, 1] }}
          >
            {!heroLoaded && <div className="hero-img-placeholder" />}
            <AnimatePresence mode="sync">
              <motion.img
                key={heroIndex}
                src={heroImages[heroIndex]?.src || undefined}
                alt={heroImages[heroIndex]?.label ?? ""}
                className="hero-img"
                initial={{ opacity: 0, scale: 1.08 }}
                animate={{ opacity: 1, scale: 1, transition: { duration: 1.0, ease: [0.4, 0, 0.2, 1] } }}
                exit={{ opacity: 0, transition: { duration: 0.5, ease: "easeIn" } }}
                onLoad={() => setHeroLoaded(true)}
              />
            </AnimatePresence>
            <div className="hero-img-overlay" />
            {heroImages[heroIndex]?.label && (
              <AnimatePresence mode="wait">
                <motion.span
                  key={heroIndex}
                  className="hero-recipe-label"
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0, transition: { delay: 0.4, duration: 0.4 } }}
                  exit={{ opacity: 0, transition: { duration: 0.2 } }}
                >
                  {heroImages[heroIndex].label}
                </motion.span>
              </AnimatePresence>
            )}
            {/* #1 Progress dots */}
            <div className="hero-dots">
              {heroImages.map((_, i) => (
                <button
                  key={i}
                  className={`hero-dot ${i === heroIndex ? "hero-dot--active" : ""}`}
                  onClick={() => setHeroIndex(i)}
                  aria-label={`Slide ${i + 1}`}
                >
                  {i === heroIndex && (
                    <span key={heroIndex} className="hero-dot-progress" />
                  )}
                </button>
              ))}
            </div>
            <div className="hero-img-text">
              <h1 className="hero-title">
                {[
                  { word: "Explore", accent: false },
                  { word: "culinary", accent: true },
                  { word: "insights", accent: false },
                ].map(({ word, accent }, i) => (
                  <motion.span
                    key={word}
                    className={accent ? "accent" : undefined}
                    initial={{ opacity: 0, y: 28, filter: "blur(6px)" }}
                    animate={{ opacity: 1, y: 0, filter: "blur(0px)" }}
                    transition={{ delay: 0.35 + i * 0.13, duration: 0.55, ease: [0.16, 1, 0.3, 1] }}
                    style={{ display: "inline-block", marginRight: "0.25em" }}
                  >
                    {word}
                  </motion.span>
                ))}
              </h1>
              <motion.p
                className="hero-sub"
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.75, duration: 0.5, ease: [0.16, 1, 0.3, 1] }}
              >
                Search, explore and enjoy cooking
              </motion.p>
              {/* #2 Search with suggestions */}
              <motion.div
                className="hero-search-wrap"
                initial={{ opacity: 0, y: 16 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.9, duration: 0.5, ease: [0.16, 1, 0.3, 1] }}
                ref={suggestionRef}
              >
                <div className="hero-search">
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" className="hero-search-icon">
                    <circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/>
                  </svg>
                  <input
                    className="hero-search-input"
                    placeholder="Search pasta, sushi, burger…"
                    value={search}
                    onChange={(e) => handleSearchChange(e.target.value)}
                    onFocus={() => { if (suggestions.length > 0) setShowSuggestions(true); }}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") {
                        if (debounceRef.current) clearTimeout(debounceRef.current);
                        searchRecipes(search);
                        setShowSuggestions(false);
                      }
                      if (e.key === "Escape") setShowSuggestions(false);
                    }}
                  />
                  <button className="hero-search-btn" onClick={() => { searchRecipes(search); setShowSuggestions(false); }}>Search</button>
                </div>
                <AnimatePresence>
                  {showSuggestions && suggestions.length > 0 && (
                    <motion.div
                      className="search-suggestions"
                      initial={{ opacity: 0, y: -8, scale: 0.97 }}
                      animate={{ opacity: 1, y: 0, scale: 1 }}
                      exit={{ opacity: 0, y: -8, scale: 0.97 }}
                      transition={{ duration: 0.18 }}
                    >
                      {suggestions.map((s) => (
                        <button
                          key={s}
                          className="suggestion-item"
                          onClick={() => { searchRecipes(s); setShowSuggestions(false); }}
                        >
                          <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/></svg>
                          {s}
                        </button>
                      ))}
                    </motion.div>
                  )}
                </AnimatePresence>
              </motion.div>
            </div>
          </motion.div>

          <motion.p
            className="quick-tags-label"
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.28, duration: 0.4, ease: [0.16, 1, 0.3, 1] }}
          >
            What I <span className="accent">cook</span><span className="accent-dark">?</span>
          </motion.p>

          <motion.div
            className="quick-tags"
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.35, duration: 0.5, ease: [0.16, 1, 0.3, 1] }}
          >
            {["🍕 Pizza", "🍝 Pasta", "🍔 Burger", "🍣 Sushi", "🥗 Salad", "🍗 Chicken", "🥩 Beef", "🍚 Risotto", "🌯 Wrap"].map((tag) => (
              <motion.button
                key={tag}
                className="tag-btn"
                onClick={() => searchRecipes(tag.split(" ")[1].toLowerCase())}
                whileHover={{ y: -3, scale: 1.04 }}
                whileTap={{ scale: 0.97 }}
              >
                {tag}
              </motion.button>
            ))}
          </motion.div>

          {/* Trending Today */}
          {trendingRecipes.length > 0 && (
            <motion.div
              className="home-section"
              initial={{ opacity: 0, y: 18 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.45, duration: 0.5 }}
            >
              <div className="home-section-header">
                <div className="trending-title-wrap">
                  <span className="trending-fire-badge">🔥</span>
                  <div>
                    <h3 className="trending-title">Trending Today</h3>
                    <p className="trending-subtitle">Most popular recipes right now</p>
                  </div>
                </div>
                <button className="home-section-link" onClick={() => searchRecipes("chicken")}>See all →</button>
              </div>
              <div className="trending-row">
                {trendingRecipes.map((r, i) => (
                  <motion.div
                    key={r.idMeal}
                    className="trending-card"
                    onClick={() => openRecipe(r.idMeal)}
                    initial={{ opacity: 0, y: 16 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: 0.5 + i * 0.06 }}
                    whileHover={{ y: -5 }}
                    whileTap={{ scale: 0.98 }}
                  >
                    <div className="trending-card-img-wrap">
                      <img src={r.strMealThumb || undefined} alt={r.strMeal} className="trending-card-img" />
                      <div className="trending-card-overlay" />
                      <span className="trending-rank">
                        <span className="trending-rank-num">{i + 1}</span>
                      </span>
                      <motion.button
                        className={`trending-fav ${isFavorited(r.idMeal) ? "trending-fav--active" : ""}`}
                        onClick={e => { e.stopPropagation(); toggleFavorite(r, e); }}
                        whileTap={{ scale: 1.4 }}
                      >
                        <svg width="13" height="13" viewBox="0 0 24 24" fill={isFavorited(r.idMeal) ? "currentColor" : "none"} stroke="currentColor" strokeWidth="2.2"><path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z"/></svg>
                      </motion.button>
                      {/* Name + meta overlaid on image */}
                      <div className="trending-card-overlay-body">
                        <p className="trending-card-name">{r.strMeal}</p>
                        <div className="trending-card-meta">
                          {r.strCategory && <span className="trending-card-cat">{r.strCategory}</span>}
                          <span className="trending-card-time">⏱ {getCookTime(r.idMeal)}</span>
                        </div>
                      </div>
                    </div>
                  </motion.div>
                ))}
              </div>
            </motion.div>
          )}

          {/* Explore by Cuisine */}
          {cuisineRecipes.length > 0 && (
            <motion.div
              className="home-section"
              initial={{ opacity: 0, y: 18 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.6, duration: 0.5 }}
            >
              <div className="home-section-header">
                <div className="trending-title-wrap">
                  <span className="trending-fire-badge">🌍</span>
                  <div>
                    <h3 className="trending-title">Explore by Cuisine</h3>
                    <p className="trending-subtitle">Dishes from around the world</p>
                  </div>
                </div>
              </div>
              <div className="cuisine-grid">
                {cuisineRecipes.map(({ cuisine, recipe }, i) => (
                  <motion.div
                    key={cuisine}
                    className="cuisine-card"
                    onClick={() => openRecipe(recipe.idMeal)}
                    initial={{ opacity: 0, scale: 0.93 }}
                    animate={{ opacity: 1, scale: 1 }}
                    transition={{ delay: 0.65 + i * 0.07 }}
                    whileHover={{ y: -5, scale: 1.03 }}
                    whileTap={{ scale: 0.97 }}
                  >
                    <img src={recipe.strMealThumb || undefined} alt={cuisine} className="cuisine-card-img" />
                    <div className="cuisine-card-overlay" />
                    <div className="cuisine-card-label">
                      <span className="cuisine-name">{cuisine}</span>
                      <span className="cuisine-recipe">{recipe.strMeal}</span>
                    </div>
                  </motion.div>
                ))}
              </div>
            </motion.div>
          )}

          {/* #9 Search history chips */}
          {searchHistory.length > 0 && (
            <motion.div
              className="history-section"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.5, duration: 0.4 }}
            >
              <span className="history-label">Recent:</span>
              <div className="history-chips">
                {searchHistory.map((q) => (
                  <button key={q} className="history-chip" onClick={() => searchRecipes(q)}>
                    <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/></svg>
                    {q}
                  </button>
                ))}
              </div>
            </motion.div>
          )}

          {/* #10 Recommended section */}
          {recommendedRecipes.length > 0 && searchHistory.length > 0 && (
            <motion.div
              className="recommended-section"
              initial={{ opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.65, duration: 0.4 }}
            >
              <div className="home-section-header" style={{marginBottom: "16px"}}>
                <div className="trending-title-wrap">
                  <span className="trending-fire-badge">✨</span>
                  <div>
                    <h3 className="trending-title">Recommended for you</h3>
                    <p className="trending-subtitle">based on "{searchHistory[0]}"</p>
                  </div>
                </div>
              </div>
              <div className="recommended-row">
                {recommendedRecipes.map((r) => (
                  <RecommendedCard key={r.idMeal} recipe={r} />
                ))}
              </div>
            </motion.div>
          )}
        </motion.section>
      );
    }

    if (page === "recipes") {
      return (
        <motion.main className="content" key="recipes" variants={pageVariants} initial="hidden" animate="visible" exit="exit">
          <div className="content-header">
            <div>
              <h2 className="section-title">
                {lastSearch ? <>Results for <span className="accent">"{lastSearch}"</span></> : "Recipes"}
              </h2>
              <p className="section-sub">
                {loading ? "Searching…" : `${filteredRecipes.length} recipe${filteredRecipes.length !== 1 ? "s" : ""} found`}
              </p>
            </div>
            <button className="back-btn" onClick={() => setPage("home")}>← Back</button>
          </div>

          {!loading && categories.length > 1 && (
            <motion.div
              className="category-filters"
              initial={{ opacity: 0, y: -8 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.3 }}
            >
              {categories.map((cat) => (
                <motion.button
                  key={cat}
                  className={`cat-chip ${categoryFilter === cat ? "cat-chip--active" : ""}`}
                  onClick={() => setCategoryFilter(cat)}
                  whileHover={{ scale: 1.05 }}
                  whileTap={{ scale: 0.96 }}
                >
                  {cat === "all" ? "All" : `${CATEGORY_ICONS[cat] ?? "🍽️"} ${cat}`}
                </motion.button>
              ))}
            </motion.div>
          )}

          {/* #4 Stagger container */}
          <motion.div
            className="grid"
            variants={gridVariants}
            initial="hidden"
            animate="visible"
          >
            {loading
              ? Array.from({ length: 8 }).map((_, i) => <SkeletonCard key={i} />)
              : filteredRecipes.map((r, i) => <RecipeCard key={r.idMeal} recipe={r} index={i} />)
            }
          </motion.div>

          {!loading && filteredRecipes.length === 0 && (
            <motion.div className="empty-state" initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.4 }}>
              <motion.div
                className="empty-icon"
                animate={{ rotate: [0, -10, 10, -10, 0] }}
                transition={{ duration: 0.6, delay: 0.3 }}
              >🔍</motion.div>
              <h3>No recipes found for <span className="accent">"{lastSearch}"</span></h3>
              <p>Try pizza, pasta, chicken or sushi</p>
              <button className="primary-btn" onClick={() => setPage("home")}>Back to Search</button>
            </motion.div>
          )}
        </motion.main>
      );
    }

    return (
      <motion.main className="content" key="favorites" variants={pageVariants} initial="hidden" animate="visible" exit="exit">
        <div className="content-header">
          <div>
            <h2 className="section-title">
              My Favorites
              <span className="section-title-icon">
                <svg width="22" height="22" viewBox="0 0 24 24" fill="currentColor" stroke="none">
                  <path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z"/>
                </svg>
              </span>
            </h2>
            <p className="section-sub">
              {favorites.length > 0 ? `${favorites.length} saved recipe${favorites.length !== 1 ? "s" : ""}` : "Your saved recipes"}
            </p>
          </div>
        </div>

        {favorites.length === 0 ? (
          <div className="empty-state">
            <motion.div
              className="empty-icon"
              animate={{ y: [0, -10, 0] }}
              transition={{ duration: 3, repeat: Infinity, ease: "easeInOut" }}
            >🍽️</motion.div>
            <h3>No favorites yet</h3>
            <p>Tap the heart on any recipe to save it here</p>
            <button className="primary-btn" onClick={() => setPage("home")}>Explore Recipes</button>
          </div>
        ) : (
          <motion.div className="grid" variants={gridVariants} initial="hidden" animate="visible">
            {favorites.map((r, i) => <RecipeCard key={r.idMeal} recipe={r} index={i} />)}
          </motion.div>
        )}
      </motion.main>
    );
  };

  // Instructions steps for step mode
  const modalSteps = modal?.strInstructions
    ? modal.strInstructions.split(/\r?\n/).filter(s => s.trim())
    : [];

  return (
    <div className={dark ? "app dark" : "app"}>

      <motion.header
        className="nav"
        initial={{ y: -80, opacity: 0 }}
        animate={{ y: 0, opacity: 1 }}
        transition={{ duration: 0.5, ease: [0.16, 1, 0.3, 1] }}
      >
        <div className="nav-left">
          <button className="hamburger" onClick={() => setMenuOpen(!menuOpen)} aria-label="Menu">
            <span className={menuOpen ? "bar open" : "bar"} />
            <span className={menuOpen ? "bar open" : "bar"} />
            <span className={menuOpen ? "bar open" : "bar"} />
          </button>
          <div
  className="logo"
  onClick={() => (window.location.href = "/")}
  style={{ cursor: "pointer" }}
>
  <svg
    width="22"
    height="22"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="2"
    strokeLinecap="round"
    strokeLinejoin="round"
    className="logo-icon"
  >
    <path d="M3 2v7c0 1.1.9 2 2 2h4a2 2 0 0 0 2-2V2"/>
    <path d="M7 2v20"/>
    <path d="M21 15V2a5 5 0 0 0-5 5v6c0 1.1.9 2 2 2h3zm0 0v7"/>
  </svg>
  Foodify
</div>

        <nav className={`nav-links ${menuOpen ? "nav-links--open" : ""}`}>
          {(["home", "recipes", "favorites"] as Page[]).map((p) => (
            <button
              key={p}
              className={page === p ? "active" : ""}
              onClick={() => { setPage(p); setMenuOpen(false); }}
            >
              {p.charAt(0).toUpperCase() + p.slice(1)}
              {p === "favorites" && favorites.length > 0 && (
                <span className="nav-count">{favorites.length}</span>
              )}
            </button>
          ))}
          <div className="mobile-search">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" className="nav-search-icon">
              <circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/>
            </svg>
            <input
              className="nav-search-input"
              placeholder="Search recipes…"
              value={search}
              onChange={(e) => handleSearchChange(e.target.value)}
              onKeyDown={(e) => { if (e.key === "Enter") { if (debounceRef.current) clearTimeout(debounceRef.current); searchRecipes(search); setMenuOpen(false); } }}
            />
          </div>
        </nav>
        </div>

        <div className="nav-right">
          <div className="nav-search">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" className="nav-search-icon">
              <circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/>
            </svg>
            <input
              className="nav-search-input"
              placeholder="Search recipes…"
              value={search}
              onChange={(e) => handleSearchChange(e.target.value)}
              onKeyDown={(e) => { if (e.key === "Enter") { if (debounceRef.current) clearTimeout(debounceRef.current); searchRecipes(search); } }}
            />
          </div>

          <button className="icon-btn" onClick={() => setDark(!dark)} aria-label="Toggle theme">
            {dark ? (
              <svg className="nav-icon" width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <circle cx="12" cy="12" r="5"/><line x1="12" y1="1" x2="12" y2="3"/><line x1="12" y1="21" x2="12" y2="23"/><line x1="4.22" y1="4.22" x2="5.64" y2="5.64"/><line x1="18.36" y1="18.36" x2="19.78" y2="19.78"/><line x1="1" y1="12" x2="3" y2="12"/><line x1="21" y1="12" x2="23" y2="12"/><line x1="4.22" y1="19.78" x2="5.64" y2="18.36"/><line x1="18.36" y1="5.64" x2="19.78" y2="4.22"/>
              </svg>
            ) : (
              <svg className="nav-icon" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"/>
              </svg>
            )}
          </button>

          <button className="icon-btn notif-btn" aria-label="Notifications" onClick={() => setNotifOpen(true)}>
            <svg className="nav-icon" width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9"/><path d="M13.73 21a2 2 0 0 1-3.46 0"/>
            </svg>
            {notifications.filter(n => !n.read).length > 0 && (
              <span className="notif-badge">{notifications.filter(n => !n.read).length}</span>
            )}
          </button>

          <div className="user-menu" ref={dropdownRef}>
            <button className="user-trigger" onClick={() => setDropdownOpen(!dropdownOpen)} aria-expanded={dropdownOpen}>
              <div className="avatar">
                <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor">
                  <path d="M12 12c2.7 0 4.8-2.1 4.8-4.8S14.7 2.4 12 2.4 7.2 4.5 7.2 7.2 9.3 12 12 12zm0 2.4c-3.2 0-9.6 1.6-9.6 4.8v2.4h19.2v-2.4c0-3.2-6.4-4.8-9.6-4.8z"/>
                </svg>
              </div>
              <div className="user-info">
                <span className="user-name">{USER.name.split(" ")[0]}</span>
                <span className="user-plan">{USER.plan}</span>
              </div>
              <span className={`chevron ${dropdownOpen ? "chevron--up" : ""}`}>›</span>
            </button>

            <AnimatePresence>
              {dropdownOpen && (
                <motion.div
                  className="dropdown"
                  initial={{ opacity: 0, scale: 0.92, y: -8 }}
                  animate={{ opacity: 1, scale: 1, y: 0 }}
                  exit={{ opacity: 0, scale: 0.92, y: -8 }}
                  transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
                >
                  {/* Gradient header */}
                  <div className="dropdown-hero">
                    <div className="dropdown-hero-content">
                      <div className="dropdown-initials-avatar">
                        {USER.name.split(" ").map(w => w[0]).join("").slice(0, 2)}
                      </div>
                      <div className="dropdown-hero-info">
                        <p className="dropdown-name">{USER.name}</p>
                        <p className="dropdown-handle">{USER.handle}</p>
                      </div>
                    </div>
                    <div className="dropdown-hero-stats">
                      <div className="dd-hero-stat">
                        <span className="dd-hero-val">{USER.streak}</span>
                        <span className="dd-hero-lbl">🔥 Streak</span>
                      </div>
                      <div className="dd-hero-sep" />
                      <div className="dd-hero-stat">
                        <span className="dd-hero-val">{favorites.length}</span>
                        <span className="dd-hero-lbl">❤️ Saved</span>
                      </div>
                      <div className="dd-hero-sep" />
                      <div className="dd-hero-stat">
                        <span className="dd-hero-val">{USER.recipesExplored}</span>
                        <span className="dd-hero-lbl">🍴 Explored</span>
                      </div>
                    </div>
                  </div>

                  <div className="dropdown-menu-list">
                    <motion.button
                      className="dropdown-item dropdown-item--icon"
                      onClick={() => { setProfileOpen(true); setDropdownOpen(false); }}
                      whileHover={{ x: 3 }} transition={{ type: "spring", stiffness: 400, damping: 25 }}
                    >
                      <span className="dd-icon-wrap dd-icon-wrap--blue">
                        <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"><path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/></svg>
                      </span>
                      <span className="dd-item-label">My Profile</span>
                      <svg className="dd-item-arrow" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><polyline points="9 18 15 12 9 6"/></svg>
                    </motion.button>

                    <motion.button
                      className="dropdown-item dropdown-item--icon"
                      onClick={() => { setPage("favorites"); setDropdownOpen(false); }}
                      whileHover={{ x: 3 }} transition={{ type: "spring", stiffness: 400, damping: 25 }}
                    >
                      <span className="dd-icon-wrap dd-icon-wrap--red">
                        <svg width="13" height="13" viewBox="0 0 24 24" fill="currentColor" stroke="none"><path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z"/></svg>
                      </span>
                      <span className="dd-item-label">Saved Recipes</span>
                      {favorites.length > 0 && <span className="dd-item-count">{favorites.length}</span>}
                      <svg className="dd-item-arrow" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><polyline points="9 18 15 12 9 6"/></svg>
                    </motion.button>

                    <motion.button
                      className="dropdown-item dropdown-item--icon"
                      onClick={() => { setSettingsOpen(true); setDropdownOpen(false); }}
                      whileHover={{ x: 3 }} transition={{ type: "spring", stiffness: 400, damping: 25 }}
                    >
                      <span className="dd-icon-wrap dd-icon-wrap--gray">
                        <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83-2.83l.06-.06A1.65 1.65 0 0 0 4.68 15a1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 2.83-2.83l.06.06A1.65 1.65 0 0 0 9 4.68a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 2.83l-.06.06A1.65 1.65 0 0 0 19.4 9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z"/></svg>
                      </span>
                      <span className="dd-item-label">Settings</span>
                      <svg className="dd-item-arrow" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><polyline points="9 18 15 12 9 6"/></svg>
                    </motion.button>

                    <div className="dropdown-divider" />

                    <motion.button
                      className="dropdown-item dropdown-item--icon dropdown-item--danger"
                      whileHover={{ x: 3 }} transition={{ type: "spring", stiffness: 400, damping: 25 }}
                    >
                      <span className="dd-icon-wrap dd-icon-wrap--danger">
                        <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"><path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/><polyline points="16 17 21 12 16 7"/><line x1="21" y1="12" x2="9" y2="12"/></svg>
                      </span>
                      <span className="dd-item-label">Sign Out</span>
                    </motion.button>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        </div>
      </motion.header>

      <AnimatePresence mode="wait">
        {renderContent()}
      </AnimatePresence>

      {/* RECIPE DETAIL MODAL */}
      <AnimatePresence>
        {modal !== null && (
          <motion.div
            className="modal-backdrop"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
            onClick={() => setModal(null)}
          >
            <motion.div
              className="modal"
              variants={modalVariants}
              initial="hidden"
              animate="visible"
              exit="exit"
              onClick={(e) => e.stopPropagation()}
            >
              {modalLoading || !modal.idMeal ? (
                <ModalSkeleton />
              ) : (
                <>
                  <button className="modal-close" onClick={() => setModal(null)}>✕</button>
                  <div className="modal-hero">
                    <img src={modal.strMealThumb || undefined} alt={modal.strMeal} />
                    <div className="modal-hero-overlay" />
                    <div className="modal-hero-content">
                      <div className="modal-tags">
                        {modal.strCategory && <span className="modal-tag">{modal.strCategory}</span>}
                        {modal.strArea && <span className="modal-tag">{modal.strArea}</span>}
                      </div>
                      <h2>{modal.strMeal}</h2>
                      <div className="modal-meta">
                        <span>🕐 {getCookTime(modal.idMeal)}</span>
                        <span>⭐ {getRating(modal.idMeal)}</span>
                        <span>🥘 {getIngredients(modal).length} ingredients</span>
                      </div>
                    </div>
                  </div>

                  {/* #6 Timer */}
                  <div className="timer-bar">
                    <div className="timer-display">
                      <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/></svg>
                      <span className={`timer-time ${timerSeconds === 0 && timerStarted ? "timer-time--done" : ""}`}>
                        {timerSeconds === 0 && timerStarted ? "Done! 🎉" : formatTimer(timerSeconds)}
                      </span>
                    </div>
                    <div className="timer-controls">
                      {!timerRunning ? (
                        <button
                          className="timer-btn timer-btn--start"
                          onClick={() => { setTimerRunning(true); setTimerStarted(true); }}
                          disabled={timerSeconds === 0}
                        >
                          ▶ Start
                        </button>
                      ) : (
                        <button className="timer-btn timer-btn--pause" onClick={() => setTimerRunning(false)}>
                          ⏸ Pause
                        </button>
                      )}
                      <button
                        className="timer-btn timer-btn--reset"
                        onClick={() => { setTimerRunning(false); setTimerStarted(false); setTimerSeconds(getCookTimeSeconds(modal.idMeal)); }}
                      >
                        ↺ Reset
                      </button>
                    </div>
                  </div>

                  <div className="modal-body">
                    <div className="modal-section">
                      <h3>Ingredients</h3>
                      <ul className="ingredients-list">
                        {getIngredients(modal).map(({ name, measure }) => (
                          <li key={name}>
                            <span className="ingredient-name">{name}</span>
                            {measure && <span className="ingredient-measure">{measure}</span>}
                          </li>
                        ))}
                      </ul>
                    </div>

                    <div className="modal-section">
                      <div className="modal-section-header">
                        <h3>Instructions</h3>
                        {/* #5 Step mode toggle */}
                        <button
                          className={`step-mode-toggle ${stepMode ? "step-mode-toggle--active" : ""}`}
                          onClick={() => { setStepMode(!stepMode); setCurrentStep(0); }}
                        >
                          {stepMode ? "📋 All steps" : "👣 Step-by-step"}
                        </button>
                      </div>

                      {stepMode ? (
                        <div className="step-mode-container">
                          <div className="step-mode-progress-bar">
                            <div
                              className="step-mode-progress-fill"
                              style={{ width: `${((currentStep + 1) / modalSteps.length) * 100}%` }}
                            />
                          </div>
                          <p className="step-mode-counter">Step {currentStep + 1} of {modalSteps.length}</p>
                          <div className="step-mode-content">
                            <p>{modalSteps[currentStep]?.trim()}</p>
                          </div>
                          <div className="step-mode-nav">
                            <button
                              className="step-nav-btn"
                              onClick={() => setCurrentStep(s => Math.max(0, s - 1))}
                              disabled={currentStep === 0}
                            >
                              ← Prev
                            </button>
                            <button
                              className="step-nav-btn step-nav-btn--next"
                              onClick={() => setCurrentStep(s => Math.min(modalSteps.length - 1, s + 1))}
                              disabled={currentStep === modalSteps.length - 1}
                            >
                              Next →
                            </button>
                          </div>
                        </div>
                      ) : (
                        <div className="instructions">
                          {modal.strInstructions
                            ?.split(/\r?\n/)
                            .filter((s) => s.trim())
                            .map((step, i) => (
                              <p key={i}>{step.trim()}</p>
                            ))}
                        </div>
                      )}
                    </div>

                    <div className="modal-actions">
                      {modal.strYoutube && (
                        <a href={modal.strYoutube} target="_blank" rel="noopener noreferrer" className="primary-btn">
                          ▶ Watch on YouTube
                        </a>
                      )}
                      <button
                        className={`outline-btn ${isFavorited(modal.idMeal) ? "outline-btn--active" : ""}`}
                        onClick={(e) => toggleFavorite(modal as Recipe, e)}
                      >
                        {isFavorited(modal.idMeal) ? "❤️ Saved" : "🤍 Save Recipe"}
                      </button>
                      {/* #7 Share button */}
                      <button className="outline-btn" onClick={handleShare}>
                        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><circle cx="18" cy="5" r="3"/><circle cx="6" cy="12" r="3"/><circle cx="18" cy="19" r="3"/><line x1="8.59" y1="13.51" x2="15.42" y2="17.49"/><line x1="15.41" y1="6.51" x2="8.59" y2="10.49"/></svg>
                        Share
                      </button>
                    </div>
                  </div>
                </>
              )}
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* TOAST NOTIFICATIONS */}
      <div className="toast-container">
        <AnimatePresence>
          {toasts.map((t) => (
            <ToastItem key={t.id} toast={t} onRemove={removeToast} />
          ))}
        </AnimatePresence>
      </div>

      {/* #12 Confetti burst */}
      {confettiBurst && (
        <>
          {Array.from({ length: 12 }).map((_, i) => {
            const angle = (i / 12) * 360;
            const dist = 60 + Math.random() * 60;
            const tx = Math.cos((angle * Math.PI) / 180) * dist;
            const ty = Math.sin((angle * Math.PI) / 180) * dist - 40;
            const rot = Math.random() * 720 - 360;
            const colors = ["#f97316", "#ef4444", "#22c55e", "#3b82f6", "#a855f7", "#f59e0b"];
            const color = colors[i % colors.length];
            return (
              <div
                key={i}
                className="confetti-particle"
                style={{
                  left: confettiBurst.x,
                  top: confettiBurst.y,
                  background: color,
                  "--tx": `${tx}px`,
                  "--ty": `${ty}px`,
                  "--rot": `${rot}deg`,
                } as React.CSSProperties}
              />
            );
          })}
        </>
      )}

      {/* NOTIFICATIONS PANEL */}
      <AnimatePresence>
        {notifOpen && (
          <>
            <motion.div className="panel-backdrop" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={() => setNotifOpen(false)} />
            <motion.div className="side-panel side-panel--narrow" initial={{ x: "100%" }} animate={{ x: 0 }} exit={{ x: "100%" }} transition={{ type: "spring", stiffness: 320, damping: 32 }}>
              <div className="panel-header">
                <div className="notif-panel-title-row">
                  <h2 className="panel-title">Notifications</h2>
                  {notifications.filter(n => !n.read).length > 0 && (
                    <span className="notif-unread-badge">{notifications.filter(n => !n.read).length} new</span>
                  )}
                </div>
                <div className="notif-panel-actions">
                  {notifications.length > 0 && (
                    <button className="notif-mark-all" onClick={() => setNotifications(prev => prev.map(n => ({ ...n, read: true })))}>
                      Mark all read
                    </button>
                  )}
                  <button className="panel-close" onClick={() => setNotifOpen(false)}>
                    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>
                  </button>
                </div>
              </div>

              <div className="panel-body">
                {notifications.length === 0 ? (
                  <div className="notif-empty">
                    <motion.div
                      className="notif-empty-icon"
                      animate={{ y: [0, -8, 0] }}
                      transition={{ duration: 3, repeat: Infinity, ease: "easeInOut" }}
                    ><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" style={{width:48,height:48,color:"var(--gray-400)"}}><path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9"/><path d="M13.73 21a2 2 0 0 1-3.46 0"/></svg></motion.div>
                    <p className="notif-empty-title">All caught up!</p>
                    <p className="notif-empty-sub">No new notifications</p>
                  </div>
                ) : (
                  <AnimatePresence initial={false}>
                    {notifications.map((n) => (
                      <motion.div
                        key={n.id}
                        className={`notif-item ${n.read ? "notif-item--read" : ""}`}
                        initial={{ opacity: 0, x: 40 }}
                        animate={{ opacity: 1, x: 0 }}
                        exit={{ opacity: 0, x: 60, height: 0, marginBottom: 0, padding: 0 }}
                        transition={{ type: "spring", stiffness: 300, damping: 26 }}
                        onClick={() => setNotifications(prev => prev.map(item => item.id === n.id ? { ...item, read: true } : item))}
                      >
                        <div className={`notif-icon-wrap notif-icon-wrap--${n.type}`}>
                          {n.type === "streak" && <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M13 2L3 14h9l-1 8 10-12h-9l1-8z"/></svg>}
                          {n.type === "suggestion" && <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M12 2a10 10 0 1 0 10 10"/><path d="M12 8v4l3 3"/></svg>}
                          {n.type === "favorite" && <svg viewBox="0 0 24 24" fill="currentColor" stroke="none"><path d="M12 21.35l-1.45-1.32C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3 19.58 3 22 5.42 22 8.5c0 3.78-3.4 6.86-8.55 11.54L12 21.35z"/></svg>}
                          {n.type === "tip" && <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/></svg>}
                          {n.type === "search" && <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/></svg>}
                        </div>
                        <div className="notif-content">
                          <p className="notif-title">{n.title}</p>
                          <p className="notif-body">{n.body}</p>
                          <span className="notif-time">{n.time}</span>
                        </div>
                        <button
                          className="notif-dismiss"
                          onClick={(e) => { e.stopPropagation(); setNotifications(prev => prev.filter(item => item.id !== n.id)); }}
                          aria-label="Dismiss"
                        >
                          <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>
                        </button>
                        {!n.read && <span className="notif-dot" />}
                      </motion.div>
                    ))}
                  </AnimatePresence>
                )}

                {notifications.length > 0 && (
                  <motion.button
                    className="notif-clear-all"
                    onClick={() => setNotifications([])}
                    whileHover={{ scale: 1.02 }}
                    whileTap={{ scale: 0.97 }}
                  >
                    <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><polyline points="3 6 5 6 21 6"/><path d="M19 6l-1 14H6L5 6"/><path d="M9 6V4h6v2"/></svg>
                    Clear all notifications
                  </motion.button>
                )}
              </div>
            </motion.div>
          </>
        )}
      </AnimatePresence>

      {/* PROFILE PANEL */}
      <AnimatePresence>
        {profileOpen && (
          <>
            <motion.div className="panel-backdrop" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={() => setProfileOpen(false)} />
            <motion.div className="side-panel" initial={{ x: "100%" }} animate={{ x: 0 }} exit={{ x: "100%" }} transition={{ type: "spring", stiffness: 320, damping: 32 }}>
              <div className="panel-header">
                <h2 className="panel-title">My Profile</h2>
                <button className="panel-close" onClick={() => setProfileOpen(false)}>
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>
                </button>
              </div>

              <div className="panel-body">
                <div className="profile-hero">
                  <div className="profile-avatar-lg">
                    <svg width="40" height="40" viewBox="0 0 24 24" fill="currentColor"><path d="M12 12c2.7 0 4.8-2.1 4.8-4.8S14.7 2.4 12 2.4 7.2 4.5 7.2 7.2 9.3 12 12 12zm0 2.4c-3.2 0-9.6 1.6-9.6 4.8v2.4h19.2v-2.4c0-3.2-6.4-4.8-9.6-4.8z"/></svg>
                  </div>
                  <div className="profile-hero-info">
                    <h3 className="profile-name">{USER.name}</h3>
                    <p className="profile-handle">{USER.handle}</p>
                    <p className="profile-bio">{USER.bio}</p>
                    <span className="plan-badge">{USER.plan}</span>
                  </div>
                </div>

                <div className="profile-stats-grid">
                  {[
                    { icon: (<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M3 2v7c0 1.1.9 2 2 2h4a2 2 0 0 0 2-2V2"/><path d="M7 2v20"/><path d="M21 15V2v0a5 5 0 0 0-5 5v6c0 1.1.9 2 2 2h3Zm0 0v7"/></svg>), value: USER.recipesExplored, label: "Explored" },
                    { icon: (<svg viewBox="0 0 24 24" fill="currentColor" stroke="none"><path d="M12 21.35l-1.45-1.32C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3 19.58 3 22 5.42 22 8.5c0 3.78-3.4 6.86-8.55 11.54L12 21.35z"/></svg>), value: favorites.length, label: "Favorites" },
                    { icon: (<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M13 2L3 14h9l-1 8 10-12h-9l1-8z"/></svg>), value: USER.streak, label: "Day Streak" },
                    { icon: (<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><rect x="3" y="4" width="18" height="18" rx="2" ry="2"/><line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/><line x1="3" y1="10" x2="21" y2="10"/></svg>), value: USER.joinedYear, label: "Member since" },
                  ].map((s) => (
                    <div key={s.label} className="profile-stat-card">
                      <span className="psc-icon">{s.icon}</span>
                      <span className="psc-value">{s.value}</span>
                      <span className="psc-label">{s.label}</span>
                    </div>
                  ))}
                </div>

                <div className="panel-section">
                  <h4 className="panel-section-title">Recent Favorites</h4>
                  {favorites.length === 0 ? (
                    <p className="panel-empty">No favorites yet. Start exploring!</p>
                  ) : (
                    <div className="profile-favorites-list">
                      {favorites.slice(0, 4).map((f) => (
                        <div key={f.idMeal} className="profile-fav-item" onClick={() => { openRecipe(f.idMeal); setProfileOpen(false); }}>
                          <img src={f.strMealThumb || undefined} alt={f.strMeal} className="profile-fav-thumb" />
                          <div className="profile-fav-info">
                            <span className="profile-fav-name">{f.strMeal}</span>
                            {f.strCategory && <span className="profile-fav-cat">{f.strCategory}</span>}
                          </div>
                          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="profile-fav-arrow"><polyline points="9 18 15 12 9 6"/></svg>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                <div className="panel-section">
                  <h4 className="panel-section-title">Account Info</h4>
                  <div className="profile-info-list">
                    <div className="profile-info-row">
                      <span className="pir-label">Name</span>
                      <span className="pir-value">{USER.name}</span>
                    </div>
                    <div className="profile-info-row">
                      <span className="pir-label">Handle</span>
                      <span className="pir-value">{USER.handle}</span>
                    </div>
                    <div className="profile-info-row">
                      <span className="pir-label">Plan</span>
                      <span className="pir-value"><span className="plan-badge">{USER.plan}</span></span>
                    </div>
                    <div className="profile-info-row">
                      <span className="pir-label">Member since</span>
                      <span className="pir-value">{USER.joinedYear}</span>
                    </div>
                  </div>
                </div>
              </div>
            </motion.div>
          </>
        )}
      </AnimatePresence>

      {/* SETTINGS PANEL */}
      <AnimatePresence>
        {settingsOpen && (
          <>
            <motion.div className="panel-backdrop" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={() => setSettingsOpen(false)} />
            <motion.div className="side-panel" initial={{ x: "100%" }} animate={{ x: 0 }} exit={{ x: "100%" }} transition={{ type: "spring", stiffness: 320, damping: 32 }}>
              <div className="panel-header">
                <h2 className="panel-title">Settings</h2>
                <button className="panel-close" onClick={() => setSettingsOpen(false)}>
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>
                </button>
              </div>

              <div className="panel-body">
                <div className="panel-section">
                  <h4 className="panel-section-title">Appearance</h4>
                  <div className="settings-list">
                    <div className="setting-row">
                      <div className="setting-info">
                        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"/></svg>
                        <div>
                          <p className="setting-label">Dark Mode</p>
                          <p className="setting-desc">Switch to dark theme</p>
                        </div>
                      </div>
                      <button className={`toggle ${dark ? "toggle--on" : ""}`} onClick={() => setDark(!dark)}>
                        <span className="toggle-knob" />
                      </button>
                    </div>
                    <div className="setting-row">
                      <div className="setting-info">
                        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><rect x="3" y="3" width="7" height="7"/><rect x="14" y="3" width="7" height="7"/><rect x="3" y="14" width="7" height="7"/><rect x="14" y="14" width="7" height="7"/></svg>
                        <div>
                          <p className="setting-label">Compact Cards</p>
                          <p className="setting-desc">Smaller cards in the grid</p>
                        </div>
                      </div>
                      <button className={`toggle ${compactCards ? "toggle--on" : ""}`} onClick={() => setCompactCards(!compactCards)}>
                        <span className="toggle-knob" />
                      </button>
                    </div>
                  </div>
                </div>

                <div className="panel-section">
                  <h4 className="panel-section-title">Preferences</h4>
                  <div className="settings-list">
                    <div className="setting-row">
                      <div className="setting-info">
                        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9"/><path d="M13.73 21a2 2 0 0 1-3.46 0"/></svg>
                        <div>
                          <p className="setting-label">Notifications</p>
                          <p className="setting-desc">Recipe suggestions & updates</p>
                        </div>
                      </div>
                      <button className={`toggle ${notifEnabled ? "toggle--on" : ""}`} onClick={() => setNotifEnabled(!notifEnabled)}>
                        <span className="toggle-knob" />
                      </button>
                    </div>
                    <div className="setting-row">
                      <div className="setting-info">
                        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/></svg>
                        <div>
                          <p className="setting-label">Auto Search</p>
                          <p className="setting-desc">Search as you type (debounce)</p>
                        </div>
                      </div>
                      <button className={`toggle ${autoSearch ? "toggle--on" : ""}`} onClick={() => setAutoSearch(!autoSearch)}>
                        <span className="toggle-knob" />
                      </button>
                    </div>
                  </div>
                </div>

                <div className="panel-section">
                  <h4 className="panel-section-title">Data</h4>
                  <div className="settings-list">
                    <div className="setting-row">
                      <div className="setting-info">
                        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><polyline points="3 6 5 6 21 6"/><path d="M19 6l-1 14H6L5 6"/><path d="M10 11v6"/><path d="M14 11v6"/><path d="M9 6V4h6v2"/></svg>
                        <div>
                          <p className="setting-label">Clear Favorites</p>
                          <p className="setting-desc">{favorites.length} saved recipes</p>
                        </div>
                      </div>
                      <button className="setting-action-btn setting-action-btn--danger" onClick={() => { setFavorites([]); addToast("Favorites cleared", "remove"); }}>Clear</button>
                    </div>
                  </div>
                </div>

                <div className="panel-section">
                  <div className="settings-about">
                    <p className="about-name">Foodify</p>
                    <p className="about-stack">React 19 · TypeScript · PostgreSQL · Framer Motion</p>
                    <p className="about-version">v1.0.0</p>
                  </div>
                </div>
              </div>
            </motion.div>
          </>
        )}
      </AnimatePresence>

      {/* #8 Bottom navigation bar (mobile only) */}
      <nav className="bottom-nav">
        <button className="bottom-nav-item" onClick={() => setPage("home")}>
          <svg width="20" height="20" viewBox="0 0 24 24" fill={page === "home" ? "currentColor" : "none"} stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M3 9.5L12 3l9 6.5V20a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V9.5z"/><polyline points="9 22 9 12 15 12 15 22"/></svg>
          <span>Home</span>
        </button>
        <button className="bottom-nav-item" onClick={() => { const el = document.querySelector<HTMLInputElement>(".hero-search-input"); if (el) el.focus(); setPage("home"); }}>
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/></svg>
          <span>Search</span>
        </button>
        <button className={`bottom-nav-item ${page === "favorites" ? "bottom-nav-item--active" : ""}`} onClick={() => setPage("favorites")}>
          <svg width="20" height="20" viewBox="0 0 24 24" fill={page === "favorites" ? "currentColor" : "none"} stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z"/></svg>
          <span>Saved</span>
        </button>
        <button className="bottom-nav-item" onClick={() => setProfileOpen(true)}>
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/></svg>
          <span>Profile</span>
        </button>
      </nav>

      <footer className="site-footer">
        <div className="site-footer__glow" />

        <div className="site-footer__inner">
          {/* Brand side */}
          <div className="site-footer__brand">
            <div className="site-footer__logo">
              <div className="site-footer__logo-icon-wrap">
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M3 2v7c0 1.1.9 2 2 2h4a2 2 0 0 0 2-2V2"/>
                  <path d="M7 2v20"/>
                  <path d="M21 15V2a5 5 0 0 0-5 5v6c0 1.1.9 2 2 2h3zm0 0v7"/>
                </svg>
              </div>
              <span>Foodify</span>
            </div>
            <p className="site-footer__tagline">Search, explore and enjoy cooking.</p>
            <div className="site-footer__socials">
              <a href="#" aria-label="Instagram" className="site-footer__social-btn">
                <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><rect x="2" y="2" width="20" height="20" rx="5" ry="5"/><path d="M16 11.37A4 4 0 1 1 12.63 8 4 4 0 0 1 16 11.37z"/><line x1="17.5" y1="6.5" x2="17.51" y2="6.5"/></svg>
              </a>
              <a href="#" aria-label="Twitter / X" className="site-footer__social-btn">
                <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M4 4l16 16M4 20L20 4"/></svg>
              </a>
              <a href="#" aria-label="YouTube" className="site-footer__social-btn">
                <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M22.54 6.42a2.78 2.78 0 0 0-1.95-1.96C18.88 4 12 4 12 4s-6.88 0-8.59.46A2.78 2.78 0 0 0 1.46 6.42 29 29 0 0 0 1 12a29 29 0 0 0 .46 5.58 2.78 2.78 0 0 0 1.95 1.96C5.12 20 12 20 12 20s6.88 0 8.59-.46a2.78 2.78 0 0 0 1.95-1.96A29 29 0 0 0 23 12a29 29 0 0 0-.46-5.58z"/><polygon points="9.75 15.02 15.5 12 9.75 8.98 9.75 15.02"/></svg>
              </a>
            </div>
          </div>

          {/* Divider */}
          <div className="site-footer__divider" />

          {/* Links */}
          <div className="site-footer__links">
            <div className="site-footer__col">
              <h4 className="site-footer__col-title">Company</h4>
              <ul>
                <li>
                  <a href="#" className="site-footer__link">
                    <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M23 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/></svg>
                    About Us
                  </a>
                </li>
                <li>
                  <a href="#" className="site-footer__link">
                    <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07A19.5 19.5 0 0 1 4.69 12a19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 3.6 1.18h3a2 2 0 0 1 2 1.72c.127.96.361 1.903.7 2.81a2 2 0 0 1-.45 2.11L7.91 8.78a16 16 0 0 0 6.29 6.29l.96-.96a2 2 0 0 1 2.11-.45c.907.339 1.85.573 2.81.7A2 2 0 0 1 22 16.92z"/></svg>
                    Contact Us
                  </a>
                </li>
              </ul>
            </div>
            <div className="site-footer__col">
              <h4 className="site-footer__col-title">Legal</h4>
              <ul>
                <li>
                  <a href="#" className="site-footer__link">
                    <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><rect x="3" y="11" width="18" height="11" rx="2" ry="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/></svg>
                    Privacy Policy
                  </a>
                </li>
                <li>
                  <a href="#" className="site-footer__link">
                    <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/><line x1="16" y1="13" x2="8" y2="13"/><line x1="16" y1="17" x2="8" y2="17"/><polyline points="10 9 9 9 8 9"/></svg>
                    Terms of Service
                  </a>
                </li>
              </ul>
            </div>
          </div>
        </div>

        <div className="site-footer__bottom">
          <span>© {new Date().getFullYear()} Foodify. All rights reserved.</span>
          <span className="site-footer__made">Made with <span className="site-footer__heart">♥</span> for food lovers</span>
        </div>
      </footer>

    </div>
  );
}
