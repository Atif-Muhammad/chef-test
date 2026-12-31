import React, { useState, useEffect } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { createPortal } from 'react-dom';
import { useNavigate, useSearchParams, useLocation, Link } from 'react-router-dom';
import {
  Check,
  Eye,
  Plus,
  Clock,
  AlertTriangle,
  Calendar,
  ArrowRight,
  ArrowLeft,
  Search,
  CheckCircle,
  Loader2,
  Heart, ChevronUp, Lock } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { bookingNo } from '../../utils/bookingNumber';
import api from '../../config/shared/api';
import CustomDatePicker from '../../components/shared/CustomDatePicker';
import Button from '../../components/shared/Button';
import ServingsStepper from '../../components/shared/ServingsStepper';
import { ageLabel, matchesAgeFilter } from '../../utils/ageGroups';
import { allergensMatch } from '../../utils/allergens';
import AgeFilterChips from '../../components/user-components/AgeFilterChips';
import { isMenuSubmitted } from '../../utils/menuState';
import DateRequestGate from '../../components/user-components/DateRequestGate';
import { SERVINGS_NOTE, batchLabel, clampServings, dishServings as visitDishServings, servingsSummary, servingsText } from '../../utils/shopping';
import { isSlotBookable, earliestBookableDate, slotOf, SLOT_LABEL } from '../../utils/bookingWindow';
import KeyIngredients from '../../components/user-components/KeyIngredients';
import { FREEZER_LABELS } from '../../utils/freezer';
import {
  formatLocalDate,
  toDateInputValue,
  formatArrivalWindow,
  convert24To12,
  parseTo24Time,
} from '../../utils/formatters';

/** A value Chef Missy set: readable, but not an input. */
function LockedField({ children }) {
  return (
    <div
      style={{
        display: 'flex',
        alignItems: 'center',
        gap: '8px',
        minHeight: '36px',
        padding: '6px 10px',
        boxSizing: 'border-box',
        borderRadius: '4px',
        border: '1px solid var(--color-border, #ece7de)',
        backgroundColor: '#f3efe7',
        fontSize: '0.82rem',
        fontWeight: 600,
        color: '#1a1814',
      }}
    >
      <Lock size={13} color="#595043" aria-hidden="true" style={{ flexShrink: 0 }} />
      <span>{children}</span>
    </div>
  );
}

export default function SelectionCart() {
  const navigate = useNavigate();
  const location = useLocation();
  const [searchParams] = useSearchParams();
  const visitIdParam = searchParams.get('visitId');
  const dateParam = searchParams.get('date');
  const {
    user,
    loading: authLoading,
    cart,
    addToCart,
    removeFromCart,
    updateCartDetails,
    clearCart,
    getDishServings,
    setDishServings,
    setStartingServings,
  } = useAuth();

  const todayStr = toDateInputValue(new Date()) || new Date().toISOString().split('T')[0];

  // Steps: 1: Plan Your Menu, 2: Select Dishes, 3: Review Menu Plan, 4: Menu Confirmed
  const [activeStep, setActiveStep] = useState(cart.visitDate ? 2 : 1);
  const [activeCat, setActiveCat] = useState('all');
  const [dockOpen, setDockOpen] = useState(false); // small screens: selected-dishes list opened from the bottom bar
  const [selectedAges, setSelectedAges] = useState([]); // Kids tab age filter; empty = All Ages
  const [search, setSearch] = useState('');
  const [error, setError] = useState('');
  const [datePastError, setDatePastError] = useState('');
  const [confirmedVisit, setConfirmedVisit] = useState(null);

  // Appointment states
  const [linkedVisit, setLinkedVisit] = useState(null);
  const [isPartialVisit, setIsPartialVisit] = useState(false);
  const [checkingDate, setCheckingDate] = useState(false);

  const queryClient = useQueryClient();
  const dishesQuery = useQuery({ queryKey: ['/dishes', { limit: 500 }] });
  const dishes = dishesQuery.data?.dishes || [];
  const fetchingDishes = dishesQuery.isLoading;

  // Favourites: heart on each card + a Favourites tab, so saved dishes are easy to reuse when planning
  const favouritesQuery = useQuery({ queryKey: ['/favourites'], enabled: !!user });
  // Booking-requests switch (admin setting) and the client's reserved dates
  const bookingConfigQuery = useQuery({ queryKey: ['/booking-config'], enabled: !!user });
  const historyQuery = useQuery({ queryKey: ['/visits/history'], enabled: !!user });
  const bookingConfig = bookingConfigQuery.data;
  const favouriteIds = new Set((favouritesQuery.data?.favourites || []).map((d) => d._id));
  const toggleFavMutation = useMutation({
    mutationFn: ({ dishId, exists }) => (exists ? api.delete(`/favourites/${dishId}`) : api.post(`/favourites/${dishId}`)),
    onMutate: async ({ dishId, exists }) => {
      await queryClient.cancelQueries({ queryKey: ['/favourites'] });
      queryClient.setQueryData(['/favourites'], (old) => {
        const list = old?.favourites || [];
        return {
          ...old,
          favourites: exists
            ? list.filter((d) => d._id !== dishId)
            : [...list, dishes.find((d) => d._id === dishId) || { _id: dishId }],
        };
      });
    },
    onSettled: () => queryClient.invalidateQueries({ queryKey: ['/favourites'] }),
  });

  // Submitting a menu changes visit data everywhere (history, details, by-date lookups)
  const submitMutation = useMutation({
    mutationFn: (payload) => api.post('/visits', payload),
    onSuccess: () => queryClient.invalidateQueries({ predicate: (q) => String(q.queryKey[0]).startsWith('/visits') }),
  });
  const loading = submitMutation.isPending;

  // Dish details dialog modal state
  const [viewingDish, setViewingDish] = useState(null);

  // Visit preference (Morning or Afternoon - no clock hours)
  const getInitialPreference = () => {
    return slotOf(cart.arrivalWindow || cart.visitPreference);
  };
  const [visitPreference, setVisitPreference] = useState(getInitialPreference());
  const [timeslotChosenByUser, setTimeslotChosenByUser] = useState(Boolean(cart.arrivalWindow || cart.visitPreference));

  // Unauthenticated user redirect if deep link visitId or date is present
  useEffect(() => {
    if (!authLoading && !user && (visitIdParam || dateParam)) {
      navigate(`/login?redirect=${encodeURIComponent(location.pathname + location.search)}`, { replace: true });
    }
  }, [user, authLoading, visitIdParam, dateParam, location, navigate]);

  // Dynamic date-based appointment fetch and prefill
  const fetchVisitForDate = async (targetDate, fallbackVisitId = null) => {
    if (!targetDate && !fallbackVisitId) {
      setLinkedVisit(null);
      setIsPartialVisit(false);
      setDatePastError('');
      return;
    }

    // Block back dates
    if (targetDate && targetDate < todayStr) {
      setDatePastError('This date is in the past. Back dates are blocked — please select an upcoming date.');
      setLinkedVisit(null);
      setIsPartialVisit(false);
      return;
    }

    setDatePastError('');
    try {
      setCheckingDate(true);
      let v = null;
      let partialFlag = false;

      // 1. Primary lookup by date (imperative fetchQuery: prefills the cart once per date pick, no background refetch)
      const byDate = targetDate ? await queryClient.fetchQuery({ queryKey: ['/visits/by-date', { date: targetDate }] }) : null;
      if (byDate?.visit) {
        v = byDate.visit;
        partialFlag = byDate.isPartial;
      } else if (fallbackVisitId) {
        // Fallback lookup by visitId if deep link provided
        const byId = await queryClient.fetchQuery({ queryKey: [`/visits/${fallbackVisitId}`] });
        if (byId?.visit && byId.visit.status !== 'cancelled') {
          v = byId.visit;
          const hasDishes = Array.isArray(v.dishes) && v.dishes.length > 0;
          const hasWindow = Boolean(
            v.arrivalWindow &&
            !v.arrivalWindow.toLowerCase().includes('confirm') &&
            !v.arrivalWindow.toLowerCase().includes('tbd') &&
            v.arrivalWindow.trim().length > 0
          );
          partialFlag = !hasDishes || !hasWindow;
        }
      }

      if (v) {
        const vDateStr = v.visitDate ? toDateInputValue(v.visitDate) : targetDate;
        if (vDateStr < todayStr) {
          setDatePastError('This appointment is in the past and cannot be modified.');
          setLinkedVisit(null);
          setIsPartialVisit(false);
          return;
        }

        setLinkedVisit(v);

        // Already submitted: only the final step. A leftover copy of this same menu is dropped from the draft;
        // any other draft is left alone, it may be for another date.
        if (isMenuSubmitted(v)) {
          setIsPartialVisit(false);
          setConfirmedVisit(v);
          const sent = new Set(v.dishes.map((d) => String(d.dishId?._id || d.dishId)));
          if (cart.visitDate === vDateStr && cart.dishes.every((d) => sent.has(String(d._id)))) clearCart();
          else if (cart.visitDate === vDateStr) updateCartDetails({ visitDate: '', arrivalWindow: '' });
          setActiveStep(4);
          return;
        }
        setIsPartialVisit(partialFlag);

        const hasAdminWindow = Boolean(
          v.arrivalWindow &&
          !v.arrivalWindow.toLowerCase().includes('confirm') &&
          !v.arrivalWindow.toLowerCase().includes('tbd') &&
          v.arrivalWindow.trim().length > 0
        );

        const pref = slotOf(v.arrivalWindow);
        setVisitPreference(pref);
        if (hasAdminWindow) {
          setTimeslotChosenByUser(true);
        } else {
          setTimeslotChosenByUser(false);
        }

        // Preload dishes if present in visit
        let visitDishes = [];
        if (Array.isArray(v.dishes) && v.dishes.length > 0) {
          visitDishes = v.dishes
            .map((item) => (typeof item.dishId === 'object' ? item.dishId : null))
            .filter((dish) => dish?._id);
        }

        // Per-dish servings saved on the booking come back into the planner
        const savedServings = {};
        (v.dishes || []).forEach((item) => {
          const id = typeof item.dishId === 'object' ? item.dishId?._id : item.dishId;
          // A dish switched to or from "1 batch" since then starts fresh: old servings aren't batches
          if (id && Boolean(item.isBatch) === Boolean(item.dishId?.isBatch)) savedServings[id] = clampServings(visitDishServings(item, v));
        });

        updateCartDetails({
          visitDate: vDateStr,
          arrivalWindow: hasAdminWindow ? v.arrivalWindow : '',
          guests: clampServings(v.guests),
          ...(visitDishes.length > 0 ? { dishServings: savedServings, shoppingRequested: Boolean(v.shoppingRequested) } : {}),
          adults: v.adults || 2,
          children: v.children || 0,
          childrenAges: v.childrenAges || '',
          notes: v.notes || v.specialRequests || '',
          dishes: visitDishes.length > 0 ? visitDishes : cart.dishes,
        });

        // Do not auto-advance to Step 2 on date selection; wait for user's manual Next button click
        if (partialFlag && (!hasAdminWindow || !vDateStr)) {
          setActiveStep(1);
        }
      } else {
        // No appointment on this date: clear prefilled linked visit & partial status
        setLinkedVisit(null);
        setIsPartialVisit(false);
        // Morning may already be too close on the first bookable day: select the time that is still open
        const other = visitPreference === 'Morning' ? 'Afternoon' : 'Morning';
        // Only for a newly picked date: a reopened draft must not change time without the client choosing it
        const switchSlot = cart.visitDate !== targetDate && !isSlotBookable(targetDate, visitPreference) && isSlotBookable(targetDate, other);
        if (switchSlot) setVisitPreference(other);
        updateCartDetails({ visitDate: targetDate, ...(switchSlot ? { arrivalWindow: other, visitPreference: other } : {}) });
      }
    } catch (err) {
      console.error('Failed to load menu for date:', err);
      setLinkedVisit(null);
      setIsPartialVisit(false);
    } finally {
      setCheckingDate(false);
    }
  };

  // Initial load effect
  const [initialLookupDone, setInitialLookupDone] = useState(false);
  useEffect(() => {
    if (authLoading || !user) return;
    // An invitation link decides on its own; only without one does the draft's date count
    const initialDate = dateParam || (visitIdParam ? '' : cart.visitDate) || '';
    Promise.resolve(initialDate || visitIdParam ? fetchVisitForDate(initialDate, visitIdParam) : null).finally(() =>
      setInitialLookupDone(true)
    );
  }, [user, authLoading, dateParam, visitIdParam]);

  const totalDishes = cart.dishes.length;
  const mainsCount = cart.dishes.filter((d) => (d.type || '').toLowerCase() === 'main').length;
  const timeIntensiveCount = cart.dishes.filter((d) => d.isTimeIntensive).length;

  // Filter dishes
  const filteredDishes = dishes.filter((dish) => {
    const dishType = (dish.type || dish.category || '').toLowerCase();
    const dishCatName = (dish.categoryId?.slug || dish.categoryId?.name || '').toLowerCase();
    const isKids =
      dishType === 'kids' ||
      dishCatName === 'kids' ||
      dishCatName.includes('kid') ||
      Boolean(dish.isKidsMeal) ||
      Boolean(dish.suitableForAges1to5);
    const matchesCat =
      activeCat === 'all' ||
      (activeCat === 'favourites' && favouriteIds.has(dish._id)) ||
      dishType === activeCat.toLowerCase() ||
      dishCatName === activeCat.toLowerCase() ||
      (activeCat === 'kids' && isKids) ||
      (activeCat === 'side' && (dishType === 'starter' || dishCatName === 'starter'));
    const matchesSearch =
      !search ||
      dish.name?.toLowerCase().includes(search.toLowerCase()) ||
      dish.description?.toLowerCase().includes(search.toLowerCase()) ||
      dish.cuisineTags?.some((t) => t.toLowerCase().includes(search.toLowerCase()));
    const matchesAge = activeCat !== 'kids' || matchesAgeFilter(dish, selectedAges);
    return matchesCat && matchesSearch && matchesAge;
  });

  // Allergen Conflict Analysis
  const isClientAllergen = (allergen) => (user?.allergies || []).some((a) => allergensMatch(a, allergen));

  const getDishConflict = (dish) => {
    const matched = (dish?.allergens || []).filter(isClientAllergen);
    return matched.length > 0 ? matched : null;
  };

  const allergenConflicts = cart.dishes.reduce((acc, dish) => {
    const matched = getDishConflict(dish);
    if (matched) {
      acc.push({ dishId: dish._id, dishName: dish.name, conflicts: matched });
    }
    return acc;
  }, []);

  // 48-hour rule per slot (Dubai time; Morning from 10:00, Afternoon from 15:00).
  // Dates Chef Missy scheduled herself are exempt, as on the server.
  const minBookableDate = earliestBookableDate() || todayStr;
  const slotOpen = (slot) => !cart.visitDate || Boolean(linkedVisit?.scheduledByAdmin) || isSlotBookable(cart.visitDate, slot);
  const noSlotOpen = Boolean(cart.visitDate) && !slotOpen('Morning') && !slotOpen('Afternoon');

  const handlePreferenceChange = (pref) => {
    if (!slotOpen(pref)) return;
    setError('');
    setVisitPreference(pref);
    setTimeslotChosenByUser(true);
    updateCartDetails({ arrivalWindow: pref, visitPreference: pref });
  };

  const hasValidAdminWindow = Boolean(
    linkedVisit?.arrivalWindow &&
    !linkedVisit.arrivalWindow.toLowerCase().includes('confirm') &&
    !linkedVisit.arrivalWindow.toLowerCase().includes('tbd') &&
    linkedVisit.arrivalWindow.trim().length > 0
  );

  // Missing fields determination: ONLY highlight if linkedVisit exists AND is partial
  const isDateMissing = Boolean(linkedVisit && isPartialVisit && !cart.visitDate);
  const isTimeslotMissing = Boolean(linkedVisit && isPartialVisit && !hasValidAdminWindow && !timeslotChosenByUser);
  const isDishesMissing = Boolean(linkedVisit && isPartialVisit && cart.dishes.length === 0);
  const hasMissingDetails = Boolean(linkedVisit && isPartialVisit && (isDateMissing || isTimeslotMissing || isDishesMissing));

  // While Chef Missy has date requests switched off, a client can only plan on a date she reserved
  const requestsOff = Boolean(bookingConfig && !bookingConfig.allowDateRequests);
  const dateLocked = requestsOff && !linkedVisit;
  // Date and time belong to Chef Missy: shown, not editable (the server keeps them too)
  const reservationLocked = Boolean(linkedVisit && (linkedVisit.scheduledByAdmin || requestsOff));
  const reservedVisits = (historyQuery.data?.visits || [])
    .filter((v) => ['pending', 'confirmed', 'ready'].includes(v.status) && toDateInputValue(v.visitDate) >= todayStr)
    .sort((a, b) => new Date(a.visitDate) - new Date(b.visitDate));
  const dateLockedMessage = 'Please choose a date Chef Missy reserved for you, or contact her to arrange one.';

  // What "Plan Your Menu" opens without a link: the reservation still waiting for a menu, otherwise the menu
  // already submitted. With date requests on, a draft the client is working on comes first.
  const hasDraft = cart.dishes.length > 0 || Boolean(cart.visitDate);
  const [autoPicked, setAutoPicked] = useState(false);
  const autoPickDue = Boolean(user && bookingConfig && !linkedVisit && !autoPicked && (requestsOff || !hasDraft));
  const waitingReservations = reservedVisits.filter((v) => !isMenuSubmitted(v));
  const pickReservation = (v) => {
    setError('');
    setActiveStep(1);
    return fetchVisitForDate(toDateInputValue(v.visitDate), v._id);
  };
  useEffect(() => {
    if (!autoPickDue || !initialLookupDone || !historyQuery.data) return;
    setAutoPicked(true);
    const submitted = reservedVisits.find(isMenuSubmitted);
    // Several waiting with requests off: the client chooses from the list
    if (waitingReservations.length > 1 && requestsOff) return;
    if (waitingReservations.length > 0) pickReservation(waitingReservations[0]);
    else if (submitted) pickReservation(submitted);
  }, [autoPickDue, initialLookupDone, historyQuery.data]);

  // A reopened draft whose date or time has passed the 48-hour limit: keep the dishes, ask for a new time
  useEffect(() => {
    if (!initialLookupDone || !bookingConfig || dateLocked || activeStep === 4) return;
    if (!cart.visitDate || slotOpen(formattedTimeslotPreview)) return;
    setActiveStep(1);
    setError('The time you chose is no longer available. Your dishes are saved. Please choose a new date or time at least 48 hours in advance.');
  }, [initialLookupDone, Boolean(bookingConfig)]);

  // Saved dishes follow the catalogue (category, allergens, Extra Prep Time), matched by ID
  useEffect(() => {
    if (!dishesQuery.data) return;
    const current = cart.dishes.map((d) => dishes.find((x) => x._id === d._id) || d);
    if (current.some((d, i) => d !== cart.dishes[i])) updateCartDetails({ dishes: current });
  }, [dishesQuery.data, linkedVisit]);
  // No longer in the catalogue. Dishes already on the booking stay allowed, as on the server.
  const onBooking = new Set((linkedVisit?.dishes || []).map((d) => String(d.dishId?._id || d.dishId)));
  const unavailableDishes =
    dishesQuery.data && initialLookupDone
      ? cart.dishes.filter((d) => !onBooking.has(d._id) && !dishes.some((x) => x._id === d._id))
      : [];

  // Leave the open booking: another reservation still waiting for its menu, or a free date when that's allowed
  const canPlanAnother = !requestsOff || waitingReservations.some((v) => v._id !== confirmedVisit?._id);
  const chooseAnotherDate = () => {
    const others = waitingReservations.filter((v) => v._id !== linkedVisit?._id && v._id !== confirmedVisit?._id);
    setAutoPicked(true);
    setLinkedVisit(null);
    setConfirmedVisit(null);
    setIsPartialVisit(false);
    setError('');
    setActiveStep(1);
    updateCartDetails({ visitDate: '', arrivalWindow: '' });
    if (requestsOff && others.length === 1) pickReservation(others[0]);
  };

  // Until it's known which booking to open, show neither the form nor the "contact her" message
  const checkingReservation =
    Boolean(user) &&
    !linkedVisit &&
    (bookingConfigQuery.isLoading ||
      (!initialLookupDone && Boolean(visitIdParam || dateParam || cart.visitDate)) ||
      (autoPickDue && (historyQuery.isLoading || Boolean(historyQuery.data))) ||
      (requestsOff && checkingDate));
  const plannerHidden = activeStep !== 4 && (checkingReservation || dateLocked);

  const handleConfirmReservation = async () => {
    if (!user) {
      navigate(`/login?redirect=${encodeURIComponent(window.location.pathname + window.location.search)}`);
      return;
    }
    if (dateNeedsFixing()) return;
    if (unavailableDishes.length > 0) {
      window.scrollTo(0, 0); // the message naming them is at the top
      return;
    }
    if (cart.dishes.length === 0) {
      setError('Please select at least one dish for your menu plan.');
      setActiveStep(2);
      return;
    }
    if (totalDishes > 7) {
      setError('You can choose up to 7 dishes per menu.');
      return;
    }
    if (timeIntensiveCount > 2) {
      setError('You can choose up to 2 dishes marked Extra Prep Time per visit.');
      return;
    }

    setError('');
    try {
      const formattedWindow = cart.arrivalWindow || visitPreference || 'Morning';

      const payload = {
        visitId: linkedVisit?._id || undefined,
        visitDate: cart.visitDate,
        arrivalWindow: formattedWindow,
        adults: cart.adults || 2,
        children: cart.children || 0,
        childrenAges: cart.childrenAges || '',
        servings: clampServings(cart.guests),
        shoppingRequested: Boolean(cart.shoppingRequested),
        notes: cart.notes || '',
        dishes: cart.dishes.map((d) => ({ dishId: d._id, course: d.type || 'main', servings: getDishServings(d._id) })),
      };
      const res = await submitMutation.mutateAsync(payload);
      setConfirmedVisit(res.data.visit || { visitDate: cart.visitDate, arrivalWindow: formattedWindow, guests: clampServings(cart.guests) });
      clearCart();
      setActiveStep(4);
    } catch (err) {
      // Submitted meanwhile (another tab or device): show that menu instead of an error
      if (err.code === 'ALREADY_SUBMITTED') await fetchVisitForDate(cart.visitDate, linkedVisit?._id);
      else {
        setError(err.message || 'Failed to submit your menu plan.');
        dishesQuery.refetch(); // a dish may have been withdrawn meanwhile: name it
      }
    }
  };

  const menuConfirmed = Boolean(confirmedVisit && confirmedVisit.status && confirmedVisit.status !== 'pending');
  const formattedTimeslotPreview = cart.arrivalWindow || visitPreference || 'Morning';

  // Date and time must be valid before every later step; otherwise back to step 1 with the reason
  const dateNeedsFixing = () => {
    const problem = dateLocked
      ? dateLockedMessage
      : !cart.visitDate
      ? 'Please select your preferred preparation date first.'
      : isTimeslotMissing
      ? 'Please choose your time preference (Morning or Afternoon) first.'
      : cart.visitDate < todayStr || !slotOpen(formattedTimeslotPreview)
      ? 'Please select a date and time slot at least 48 hours in advance.'
      : '';
    setError(problem);
    if (problem) setActiveStep(1);
    return Boolean(problem);
  };

  // "Your Selected Dishes" button: details -> dishes -> review
  const goToNextStep = () => {
    if (dateNeedsFixing()) return;
    if (activeStep === 1) {
      setActiveStep(2);
      return;
    }
    if (cart.dishes.length === 0) {
      setError('Please select at least one dish for your menu plan.');
      return;
    }
    setDockOpen(false);
    setActiveStep(3);
  };

  return (
    <div className="user-page-container">
      <style>{`
        @keyframes spin {
          0% { transform: rotate(0deg); }
          100% { transform: rotate(360deg); }
        }

        /* Section / Step Transitions */
        @keyframes stepFadeInUp {
          0% {
            opacity: 0;
            transform: translateY(12px);
          }
          100% {
            opacity: 1;
            transform: translateY(0);
          }
        }

        .step-transition {
          animation: stepFadeInUp 0.32s cubic-bezier(0.16, 1, 0.3, 1) forwards;
        }

        /* Category Grid Transitions */
        @keyframes gridFadeIn {
          0% {
            opacity: 0;
            transform: translateY(8px);
          }
          100% {
            opacity: 1;
            transform: translateY(0);
          }
        }

        .course-grid-transition {
          animation: gridFadeIn 0.26s cubic-bezier(0.16, 1, 0.3, 1) forwards;
        }

        /* Dish Card Hover & Selection Feedback */
        .dish-card-anim {
          transition: transform 0.22s cubic-bezier(0.16, 1, 0.3, 1), box-shadow 0.22s cubic-bezier(0.16, 1, 0.3, 1), border-color 0.2s ease, background-color 0.2s ease !important;
        }

        .dish-card-anim:hover {
          transform: translateY(-3px);
          box-shadow: 0 6px 18px rgba(46, 59, 18, 0.08) !important;
        }

        .dish-card-anim:active {
          transform: scale(0.985);
        }

        /* Pop animation for checkmark selection indicator */
        @keyframes checkmarkPopIn {
          0% {
            transform: scale(0.4);
            opacity: 0;
          }
          70% {
            transform: scale(1.18);
            opacity: 1;
          }
          100% {
            transform: scale(1);
            opacity: 1;
          }
        }

        .animate-pop-check {
          animation: checkmarkPopIn 0.26s cubic-bezier(0.175, 0.885, 0.32, 1.275) forwards;
        }

        /* Large Green Success Icon Bounce (Menu Submitted) */
        @keyframes successIconBounce {
          0% {
            transform: scale(0);
            opacity: 0;
          }
          50% {
            transform: scale(1.22);
            opacity: 1;
          }
          72% {
            transform: scale(0.92);
          }
          100% {
            transform: scale(1);
            opacity: 1;
          }
        }

        .animate-success-bounce {
          animation: successIconBounce 0.5s cubic-bezier(0.175, 0.885, 0.32, 1.275) forwards;
        }

        /* Stagger animation for the 5 Next Steps */
        @keyframes staggerStepSlide {
          0% {
            opacity: 0;
            transform: translateX(-12px);
          }
          100% {
            opacity: 1;
            transform: translateX(0);
          }
        }

        .stagger-step {
          animation: staggerStepSlide 0.36s cubic-bezier(0.16, 1, 0.3, 1) forwards;
          opacity: 0;
        }

        /* Side Cart Item Slide-in */
        @keyframes sideItemSlideIn {
          0% {
            opacity: 0;
            transform: translateX(14px);
          }
          100% {
            opacity: 1;
            transform: translateX(0);
          }
        }

        .side-cart-item {
          animation: sideItemSlideIn 0.24s cubic-bezier(0.16, 1, 0.3, 1) forwards;
        }

        /* Interactive Button Feel */
        .btn-anim {
          transition: transform 0.18s cubic-bezier(0.16, 1, 0.3, 1), box-shadow 0.18s cubic-bezier(0.16, 1, 0.3, 1), background-color 0.15s ease !important;
        }

        .btn-anim:hover:not(:disabled) {
          transform: translateY(-1px);
          box-shadow: 0 4px 12px rgba(46, 59, 18, 0.14) !important;
        }

        .btn-anim:active:not(:disabled) {
          transform: scale(0.97);
        }

        /* Submitting pulse effect */
        @keyframes submitPulseAnim {
          0% {
            box-shadow: 0 0 0 0 rgba(46, 59, 18, 0.35);
          }
          70% {
            box-shadow: 0 0 0 8px rgba(46, 59, 18, 0);
          }
          100% {
            box-shadow: 0 0 0 0 rgba(46, 59, 18, 0);
          }
        }

        .btn-submitting {
          animation: submitPulseAnim 1.4s infinite !important;
        }
      `}</style>
      {/* Back Link */}
      <div style={{ marginBottom: '10px' }}>
        <Link
          to="/home"
          style={{
            fontSize: '0.74rem',
            color: 'var(--color-text-muted, #716c62)',
            display: 'inline-flex',
            alignItems: 'center',
            gap: '5px',
            textDecoration: 'none',
            fontWeight: 500,
          }}
        >
          <ArrowLeft size={13} />
          <span>Back</span>
        </Link>
      </div>

      {/* Pre-Scheduled Box Banner */}
      {linkedVisit && activeStep !== 4 && (
        hasMissingDetails ? (
          /* Amber Incomplete Details Alert Banner */
          <div
            style={{
              backgroundColor: '#fffbeb',
              border: '1.5px solid #d97706',
              borderRadius: '4px',
              padding: '12px 16px',
              marginBottom: '16px',
              display: 'flex',
              alignItems: 'flex-start',
              gap: '12px',
            }}
          >
            <AlertTriangle size={18} color="#d97706" style={{ marginTop: '2px', flexShrink: 0 }} />
            <div style={{ flex: 1 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap', marginBottom: '4px' }}>
                <span style={{ fontSize: '0.82rem', fontWeight: 700, color: '#92400e' }}>
                  Date Reserved by Chef Missy &bull; Missing Details Required
                </span>
                <span
                  style={{
                    fontSize: '0.64rem',
                    fontWeight: 700,
                    backgroundColor: '#fde68a',
                    color: '#78350f',
                    padding: '2px 7px',
                    borderRadius: '3px',
                    textTransform: 'uppercase',
                    letterSpacing: '0.4px',
                  }}
                >
                  Action Required
                </span>
              </div>
              <p style={{ margin: '0 0 8px', fontSize: '0.74rem', color: '#78350f', lineHeight: 1.45 }}>
                Chef Missy initiated this menu plan for you. The fields highlighted in <strong>amber</strong> below need to be completed before your menu plan can be confirmed.
              </p>
              <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
                {isDateMissing && (
                  <span
                    onClick={() => setActiveStep(1)}
                    style={{
                      fontSize: '0.70rem',
                      fontWeight: 600,
                      color: '#92400e',
                      backgroundColor: '#fef3c7',
                      border: '1px solid #fcd34d',
                      padding: '2px 8px',
                      borderRadius: '3px',
                      cursor: 'pointer',
                    }}
                  >
                    ⚠ Date Missing (Step 1)
                  </span>
                )}
                {isTimeslotMissing && (
                  <span
                    onClick={() => setActiveStep(1)}
                    style={{
                      fontSize: '0.70rem',
                      fontWeight: 600,
                      color: '#92400e',
                      backgroundColor: '#fef3c7',
                      border: '1px solid #fcd34d',
                      padding: '2px 8px',
                      borderRadius: '3px',
                      cursor: 'pointer',
                    }}
                  >
                    ⚠ Timeslot Missing (Step 1)
                  </span>
                )}
                {isDishesMissing && (
                  <span
                    onClick={() => {
                      if (cart.visitDate) setActiveStep(2);
                    }}
                    style={{
                      fontSize: '0.70rem',
                      fontWeight: 600,
                      color: '#92400e',
                      backgroundColor: '#fef3c7',
                      border: '1px solid #fcd34d',
                      padding: '2px 8px',
                      borderRadius: '3px',
                      cursor: 'pointer',
                    }}
                  >
                    ⚠ Dishes Missing ({cart.dishes.length}/7 selected &bull; Step 2)
                  </span>
                )}
              </div>
            </div>
          </div>
        ) : (
          /* All Details Present - Clean Green/Olive Banner */
          <div
            style={{
              backgroundColor: '#fbf9f5',
              border: '1px solid #d5cebf',
              borderRadius: '4px',
              padding: '10px 14px',
              marginBottom: '14px',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: '10px',
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
              <CheckCircle size={16} color="var(--color-primary, #2e3b12)" />
              <div>
                <span style={{ fontSize: '0.80rem', fontWeight: 700, color: 'var(--color-primary, #2e3b12)' }}>
                  {linkedVisit.scheduledByAdmin ? 'Date Reserved by Chef Missy' : 'Your Booking'}
                </span>
                <p style={{ margin: 0, fontSize: '0.73rem', color: '#4a463e' }}>
                  Scheduled for{' '}
                  <strong>
                    {formatLocalDate(linkedVisit.visitDate, {
                      weekday: 'short',
                      month: 'short',
                      day: 'numeric',
                      year: 'numeric',
                    })}
                  </strong>
                  {linkedVisit.arrivalWindow ? ` (${formatArrivalWindow(linkedVisit.arrivalWindow)})` : ''} •{' '}
                  <strong>{servingsText(linkedVisit)}</strong>. Review or personalise your menu plan below.
                </p>
              </div>
            </div>
          </div>
        )
      )}

      {/* Page Header */}
      <div style={{ marginBottom: '16px' }}>
        <h1
          style={{
            fontSize: '1.45rem',
            color: 'var(--color-primary, #2e3b12)',
            margin: '0 0 3px',
            fontFamily: 'var(--font-heading)',
            fontWeight: 700,
            letterSpacing: '-0.3px',
          }}
        >
          {activeStep === 1
            ? 'Plan Your Menu'
            : activeStep === 2
            ? 'Select Dishes'
            : activeStep === 3
            ? 'Review Your Menu'
            : menuConfirmed
            ? 'Menu Confirmed'
            : 'Menu Submitted'}
        </h1>
        <p style={{ color: 'var(--color-text-muted, #716c62)', fontSize: '0.78rem', margin: 0 }}>
          {activeStep === 1
            ? plannerHidden
              ? 'Chef Missy arranges each date with you personally.'
              : reservationLocked
                ? 'Your date and time are reserved. Choose your servings and add any special requests.'
                : 'Set your preferred preparation date, time preference, and portions for Chef Missy.'
            : activeStep === 2
            ? 'Select fresh chef-crafted dishes for your meal preparation.'
            : activeStep === 3
            ? 'Please review your menu and details before submitting.'
            : menuConfirmed
            ? 'Your menu has been confirmed.'
            : 'Your menu has been sent to Chef Missy for review.'}
        </p>
      </div>

      {plannerHidden ? (
        checkingReservation ? (
          <p role="status" style={{ padding: '40px 0', textAlign: 'center', fontSize: '0.84rem', color: '#595043' }}>Checking your reservation...</p>
        ) : (
          <DateRequestGate reservedVisits={reservedVisits} whatsappLink={bookingConfig?.whatsappLink} onPick={pickReservation} />
        )
      ) : (
        <>
      {/* Stepper with Lucide Tick */}
      <div
        className="user-stepper-wrap"
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          maxWidth: '620px',
          margin: '0 auto 24px',
          position: 'relative',
        }}
      >
        <div
          style={{
            position: 'absolute',
            top: '15px',
            left: '12%',
            right: '12%',
            height: '2px',
            backgroundColor: '#ece7de',
            zIndex: 1,
          }}
        >
          <div
            style={{
              height: '100%',
              backgroundColor: 'var(--color-primary, #2e3b12)',
              width: activeStep === 1 ? '0%' : activeStep === 2 ? '33%' : activeStep === 3 ? '66%' : '100%',
              transition: 'width 250ms ease',
            }}
          />
        </div>

        <div style={{ display: 'flex', justifyContent: 'space-between', width: '100%', zIndex: 2 }}>
          {/* Step 1 */}
          <div
            className="user-stepper-item"
            style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', cursor: activeStep === 4 ? 'default' : 'pointer', width: '25%' }}
            onClick={() => activeStep !== 4 && setActiveStep(1)}
          >
            <div
              className="user-stepper-circle"
              style={{
                width: '32px',
                height: '32px',
                borderRadius: '50%',
                backgroundColor: activeStep >= 1 ? '#2e3b12' : '#ffffff',
                color: '#ffffff',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                fontSize: '0.80rem',
                fontWeight: 700,
                border: '2px solid #2e3b12',
                boxShadow: 'none',
              }}
            >
              {activeStep > 1 ? <Check size={16} color="#ffffff" strokeWidth={3} /> : '1'}
            </div>
            <span
              className="user-stepper-label"
              style={{
                fontSize: '0.74rem',
                marginTop: '6px',
                fontWeight: activeStep === 1 ? 700 : 500,
                color: activeStep === 1 ? 'var(--color-primary, #2e3b12)' : '#4a463e',
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: '4px',
                textAlign: 'center',
              }}
            >
              <span className="user-stepper-text-desktop">Plan Your Menu</span>
              <span className="user-stepper-text-mobile">Plan Menu</span>
              {(isDateMissing || isTimeslotMissing) && (
                <span
                  style={{
                    width: '6px',
                    height: '6px',
                    borderRadius: '50%',
                    backgroundColor: '#d97706',
                    display: 'inline-block',
                    flexShrink: 0,
                  }}
                  title="Required details missing"
                />
              )}
            </span>
          </div>

          {/* Step 2 */}
          <div
            className="user-stepper-item"
            style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', cursor: activeStep === 4 ? 'default' : 'pointer', width: '25%' }}
            onClick={() => {
              if (activeStep === 4) return;
              if (dateNeedsFixing()) return;
              setError('');
              setActiveStep(2);
            }}
          >
            <div
              className="user-stepper-circle"
              style={{
                width: '32px',
                height: '32px',
                borderRadius: '50%',
                backgroundColor: activeStep >= 2 ? '#2e3b12' : '#ffffff',
                color: activeStep >= 2 ? '#ffffff' : '#716c62',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                fontSize: '0.80rem',
                fontWeight: 700,
                border: `2px solid ${activeStep >= 2 ? '#2e3b12' : '#dcd5ca'}`,
                boxShadow: 'none',
              }}
            >
              {activeStep > 2 ? <Check size={16} color="#ffffff" strokeWidth={3} /> : '2'}
            </div>
            <span
              className="user-stepper-label"
              style={{
                fontSize: '0.74rem',
                marginTop: '6px',
                fontWeight: activeStep === 2 ? 700 : 500,
                color: activeStep === 2 ? 'var(--color-primary, #2e3b12)' : '#4a463e',
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: '4px',
                textAlign: 'center',
              }}
            >
              <span className="user-stepper-text-desktop">Select Dishes</span>
              <span className="user-stepper-text-mobile">Dishes</span>
              {isDishesMissing && (
                <span
                  style={{
                    width: '6px',
                    height: '6px',
                    borderRadius: '50%',
                    backgroundColor: '#d97706',
                    display: 'inline-block',
                    flexShrink: 0,
                  }}
                  title="Dishes required"
                />
              )}
            </span>
          </div>

          {/* Step 3 */}
          <div
            className="user-stepper-item"
            style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', cursor: activeStep === 4 ? 'default' : 'pointer', width: '25%' }}
            onClick={() => {
              if (activeStep === 4) return;
              if (dateNeedsFixing()) return;
              if (cart.dishes.length === 0) {
                setError('Please select at least one dish for your menu plan.');
                return;
              }
              setError('');
              setActiveStep(3);
            }}
          >
            <div
              className="user-stepper-circle"
              style={{
                width: '32px',
                height: '32px',
                borderRadius: '50%',
                backgroundColor: activeStep >= 3 ? '#2e3b12' : '#ffffff',
                color: activeStep >= 3 ? '#ffffff' : '#716c62',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                fontSize: '0.80rem',
                fontWeight: 700,
                border: `2px solid ${activeStep >= 3 ? '#2e3b12' : '#dcd5ca'}`,
                boxShadow: 'none',
              }}
            >
              {activeStep > 3 ? <Check size={16} color="#ffffff" strokeWidth={3} /> : '3'}
            </div>
            <span
              className="user-stepper-label"
              style={{
                fontSize: '0.74rem',
                marginTop: '6px',
                fontWeight: activeStep === 3 ? 700 : 500,
                color: activeStep === 3 ? 'var(--color-primary, #2e3b12)' : '#4a463e',
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
                textAlign: 'center',
              }}
            >
              <span className="user-stepper-text-desktop">Review Your Menu</span>
              <span className="user-stepper-text-mobile">Review</span>
            </span>
          </div>

          {/* Step 4 */}
          <div
            className="user-stepper-item"
            style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', width: '25%' }}
          >
            <div
              className="user-stepper-circle"
              style={{
                width: '32px',
                height: '32px',
                borderRadius: '50%',
                backgroundColor: activeStep === 4 ? '#2e3b12' : '#ffffff',
                color: activeStep === 4 ? '#ffffff' : '#716c62',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                fontSize: '0.80rem',
                fontWeight: 700,
                border: `2px solid ${activeStep === 4 ? '#2e3b12' : '#dcd5ca'}`,
                boxShadow: 'none',
              }}
            >
              {activeStep === 4 ? <Check size={16} color="#ffffff" strokeWidth={3} /> : '4'}
            </div>
            <span
              className="user-stepper-label"
              style={{
                fontSize: '0.74rem',
                marginTop: '6px',
                fontWeight: activeStep === 4 ? 700 : 500,
                color: activeStep === 4 ? 'var(--color-primary, #2e3b12)' : '#4a463e',
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
                textAlign: 'center',
              }}
            >
              <span className="user-stepper-text-desktop">Menu Submitted</span>
              <span className="user-stepper-text-mobile">Submitted</span>
            </span>
          </div>
        </div>
      </div>

      {error && (
        <div
          style={{
            padding: '9px 12px',
            backgroundColor: '#fee2e2',
            border: '1px solid #fecaca',
            color: '#b91c1c',
            borderRadius: '4px',
            marginBottom: '14px',
            fontSize: '0.76rem',
            display: 'flex',
            alignItems: 'center',
            gap: '6px',
          }}
        >
          <AlertTriangle size={14} color="#b91c1c" style={{ flexShrink: 0 }} />
          <span>{error}</span>
        </div>
      )}

      {activeStep !== 4 && unavailableDishes.length > 0 && (
        <div
          role="alert"
          style={{
            padding: '9px 12px',
            backgroundColor: '#fffbeb',
            border: '1px solid #fcd34d',
            color: '#92400e',
            borderRadius: '4px',
            marginBottom: '14px',
            fontSize: '0.76rem',
            display: 'flex',
            alignItems: 'center',
            flexWrap: 'wrap',
            gap: '8px',
          }}
        >
          <AlertTriangle size={14} color="#d97706" style={{ flexShrink: 0 }} />
          <span style={{ flex: '1 1 200px' }}>
            No longer available: <strong>{unavailableDishes.map((d) => d.name).join(', ')}</strong>. Please remove before submitting.
          </span>
          <Button variant="outline" size="sm" onClick={() => unavailableDishes.forEach((d) => removeFromCart(d._id))}>
            Remove
          </Button>
        </div>
      )}

      {/* Step 4: Menu Submitted / Confirmation Receipt */}
      {activeStep === 4 ? (
        <div
          key="step-4"
          className="step-transition"
          style={{
            backgroundColor: '#ffffff',
            borderRadius: '12px',
            border: '1px solid var(--color-border, #ece7de)',
            padding: '36px 30px',
            maxWidth: '520px',
            margin: '20px auto',
            boxShadow: '0 4px 20px rgba(0, 0, 0, 0.04)',
          }}
        >
          {/* Top Green Check Icon */}
          <div
            className="animate-success-bounce"
            style={{
              width: '42px',
              height: '42px',
              borderRadius: '50%',
              border: '2.5px solid #16a34a',
              backgroundColor: '#ffffff',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              margin: '0 auto 16px',
            }}
          >
            <Check size={22} color="#16a34a" strokeWidth={3} />
          </div>

          {/* Headline */}
          <h2
            style={{
              fontSize: '1.45rem',
              fontWeight: 700,
              color: '#111827',
              margin: '0 0 8px',
              textAlign: 'center',
              letterSpacing: '-0.02em',
              fontFamily: 'inherit',
            }}
          >
            {menuConfirmed ? 'Your menu has been confirmed.' : 'Your menu has been sent to Chef Missy for review.'}
          </h2>

          {/* Subtitle */}
          <p
            style={{
              fontSize: '0.86rem',
              color: '#6b7280',
              margin: '0 0 20px',
              textAlign: 'center',
              lineHeight: 1.45,
            }}
          >
            {!menuConfirmed
              ? 'Status: Pending Approval. Your shopping list will be available once your menu is approved.'
              : confirmedVisit.shoppingListShared
                ? 'Your shopping list is ready! Open your menu to see it.'
                : 'Your shopping list will appear in your menu once Chef Missy shares it.'}
          </p>

          {/* Thin Light Divider */}
          <div style={{ height: '1px', backgroundColor: '#f3f4f6', margin: '0 0 20px' }} />

          {!menuConfirmed && (
          <>
          {/* Thank You Note */}
          <p
            style={{
              fontSize: '0.84rem',
              color: '#4b5563',
              lineHeight: 1.55,
              textAlign: 'center',
              margin: '0 0 24px',
            }}
          >
            Thank you for selecting your dishes! Chef Missy will personally review your menu and any special requests before confirming your selection.
          </p>

          {/* What Happens Next Section */}
          <h3
            style={{
              fontSize: '0.90rem',
              fontWeight: 700,
              color: '#111827',
              margin: '0 0 12px',
              textAlign: 'left',
              fontFamily: 'inherit',
            }}
          >
            What happens next?
          </h3>

          <div style={{ display: 'flex', flexDirection: 'column', gap: '12px', marginBottom: '20px' }}>
            {[
              {
                num: 1,
                en: 'Your menu and special requests will be reviewed.',
                jp: 'メニューと特別なリクエストを確認します。',
              },
              {
                num: 2,
                en: "We'll contact you if any adjustments are needed.",
                jp: '調整が必要な場合のみご連絡します。',
              },
              {
                num: 3,
                en: 'Your menu will be confirmed once approved by Chef Missy.',
                jp: 'Chef Missy が承認するとメニューが確定します。',
              },
              {
                num: 4,
                en: "You'll receive a shopping list once your menu is confirmed.",
                jp: 'メニュー確定後に買い出しリストをお送りします。',
              },
              {
                num: 5,
                en: 'Your meals will be freshly prepared on your chosen date.',
                jp: '予定された訪問日に合わせて、心を込めて調理します。',
              },
            ].map((step, idx) => (
              <div
                key={step.num}
                className="stagger-step"
                style={{
                  display: 'flex',
                  alignItems: 'flex-start',
                  gap: '10px',
                  textAlign: 'left',
                  animationDelay: `${0.08 + idx * 0.08}s`,
                }}
              >
                <div
                  style={{
                    width: '22px',
                    height: '22px',
                    borderRadius: '50%',
                    backgroundColor: '#f3f4f6',
                    color: '#111827',
                    fontSize: '0.72rem',
                    fontWeight: 700,
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    flexShrink: 0,
                    marginTop: '1px',
                  }}
                >
                  {step.num}
                </div>
                <div style={{ flex: 1 }}>
                  <div style={{ fontSize: '0.76rem', fontWeight: 600, color: '#111827', lineHeight: 1.35 }}>
                    {step.en}
                  </div>
                  <div style={{ fontSize: '0.66rem', color: '#6b7280', marginTop: '2px', lineHeight: 1.35 }}>
                    {step.jp}
                  </div>
                </div>
              </div>
            ))}
          </div>
          </>
          )}

          {/* Booking Summary Box */}
          <div
            className="cart-submitted-summary"
            style={{
              padding: '10px 14px',
              backgroundColor: '#fbf9f5',
              borderRadius: '6px',
              border: '1px solid #ece7de',
              marginBottom: '18px',
              textAlign: 'left',
              fontSize: '0.72rem',
              color: '#4a463e',
            }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '5px' }}>
              <span style={{ color: '#716c62', fontSize: '0.69rem' }}>Status</span>
              <span style={{ fontWeight: 600, color: '#059669' }}>{menuConfirmed ? 'Confirmed' : 'Submitted'}</span>
            </div>
            <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '5px' }}>
              <span style={{ color: '#716c62', fontSize: '0.69rem' }}>Booking Number</span>
              <span style={{ fontWeight: 700, color: '#1a1814', fontFamily: 'monospace', fontSize: '0.8rem' }}>{bookingNo(confirmedVisit)}</span>
            </div>
            <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '5px' }}>
              <span style={{ color: '#716c62', fontSize: '0.69rem' }}>Date</span>
              <span style={{ fontWeight: 600, color: '#1a1814' }}>
                {confirmedVisit?.visitDate
                  ? new Date(confirmedVisit.visitDate).toLocaleDateString(undefined, {
                      weekday: 'short',
                      month: 'short',
                      day: 'numeric',
                      year: 'numeric',
                    })
                  : 'Selected Date'}
              </span>
            </div>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline' }}>
              <span style={{ color: '#716c62', fontSize: '0.69rem' }}>Time Preference</span>
              <span style={{ fontWeight: 600, color: '#1a1814', textAlign: 'right' }}>
                {slotOf(confirmedVisit?.arrivalWindow || formattedTimeslotPreview)}
                {/\d/.test(confirmedVisit?.arrivalWindow || '') && (
                  <span style={{ fontSize: '0.72rem', color: '#524d43', fontWeight: 500, marginLeft: '6px' }}>
                    ({formatArrivalWindow(confirmedVisit.arrivalWindow)})
                  </span>
                )}
              </span>
            </div>
          </div>

          <p style={{ margin: '0 0 16px', fontSize: '0.78rem', lineHeight: 1.5, color: '#4a463e', textAlign: 'center' }}>
            Need to change something? Open your menu to request a change. To cancel,{' '}
            {bookingConfig?.whatsappLink ? (
              <a href={bookingConfig.whatsappLink} target="_blank" rel="noopener noreferrer" style={{ color: 'var(--color-primary, #2e3b12)', fontWeight: 700 }}>
                message Chef Missy on WhatsApp
              </a>
            ) : (
              'please contact Chef Missy'
            )}
            .
          </p>

          {/* Action Links */}
          <div
            className="cart-submitted-actions"
            style={{ display: 'flex', gap: '8px', justifyContent: 'center', flexWrap: 'wrap' }}
          >
            <Link
              to="/history"
              className="btn-anim cart-submitted-btn-primary"
              style={{
                padding: '7px 14px',
                borderRadius: '4px',
                backgroundColor: 'var(--color-primary, #2e3b12)',
                color: '#ffffff',
                fontSize: '0.72rem',
                fontWeight: 600,
                textDecoration: 'none',
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: '5px',
                whiteSpace: 'nowrap',
              }}
            >
              <span>View Past Menus</span>
              <ArrowRight size={12} />
            </Link>
            <Link
              to={confirmedVisit?._id ? `/visits/${confirmedVisit._id}` : '/history'}
              className="btn-anim cart-submitted-btn-secondary"
              style={{
                padding: '7px 14px',
                borderRadius: '4px',
                backgroundColor: '#ffffff',
                color: 'var(--color-primary, #2e3b12)',
                border: '1px solid var(--color-border, #ece7de)',
                fontSize: '0.72rem',
                fontWeight: 600,
                textDecoration: 'none',
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
                whiteSpace: 'nowrap',
              }}
            >
              View Menu
            </Link>
            {canPlanAnother && (
              <button
                type="button"
                onClick={chooseAnotherDate}
                className="btn-anim cart-submitted-btn-secondary"
                style={{
                  padding: '7px 14px',
                  borderRadius: '4px',
                  backgroundColor: '#ffffff',
                  color: 'var(--color-primary, #2e3b12)',
                  border: '1px solid var(--color-border, #ece7de)',
                  fontSize: '0.72rem',
                  fontWeight: 600,
                  fontFamily: 'inherit',
                  cursor: 'pointer',
                  whiteSpace: 'nowrap',
                }}
              >
                Book an Additional Date
              </button>
            )}
          </div>
        </div>
      ) : activeStep === 3 ? (
        /* Step 3: Review Your Box */
        <div key="step-3" className="step-transition user-split-2col">
          <div>
            {/* Selected Courses Grouped */}
            <div
              style={{
                backgroundColor: '#ffffff',
                borderRadius: '4px',
                border: '1px solid var(--color-border, #ece7de)',
                padding: '16px',
                boxShadow: 'none',
                marginBottom: '14px',
              }}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '12px' }}>
                <h3 style={{ fontSize: '0.94rem', color: '#1a1814', margin: 0, fontWeight: 700 }}>
                  Dishes in Your Menu Plan ({cart.dishes.length})
                </h3>
                <button
                  type="button"
                  onClick={() => setActiveStep(2)}
                  style={{
                    background: 'none',
                    border: 'none',
                    color: 'var(--color-primary, #2e3b12)',
                    fontSize: '0.74rem',
                    cursor: 'pointer',
                    fontWeight: 600,
                    textDecoration: 'underline',
                  }}
                >
                  + Add / Edit Dishes
                </button>
              </div>

              {cart.dishes.length === 0 ? (
                <p style={{ color: 'var(--color-text-muted, #716c62)', fontSize: '0.78rem' }}>No dishes selected yet.</p>
              ) : (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                  {[...cart.dishes]
                    .sort((a, b) => (getDishConflict(b) ? 1 : 0) - (getDishConflict(a) ? 1 : 0))
                    .map((dish) => {
                      const conflicts = getDishConflict(dish);
                      return (
                        <div
                          key={dish._id}
                          style={{
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'space-between',
                            padding: '8px 12px',
                            borderRadius: '4px',
                            border: conflicts ? '1px solid #fca5a5' : '1px solid #ede8df',
                            backgroundColor: conflicts ? '#fef2f2' : '#fbf9f5',
                            transition: 'all 0.15s ease',
                          }}
                        >
                          <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                            <div style={{ width: '42px', height: '42px', borderRadius: '4px', overflow: 'hidden', flexShrink: 0 }}>
                              <img
                                src={dish.photoUrl || '/assets/dish-placeholder.svg'}
                                alt={dish.name}
                                style={{ width: '100%', height: '100%', objectFit: 'cover' }}
                                onError={(e) => {
                                  e.target.src = '/assets/dish-placeholder.svg';
                                }}
                              />
                            </div>
                            <div>
                              <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                                <span style={{ fontSize: '0.80rem', fontWeight: 600, color: '#1a1814' }}>{dish.name}</span>
                                {conflicts && (
                                  <span
                                    style={{
                                      fontSize: '0.66rem',
                                      padding: '1.5px 6px',
                                      borderRadius: '3px',
                                      backgroundColor: '#fee2e2',
                                      border: '1px solid #fca5a5',
                                      color: '#991b1b',
                                      fontWeight: 600,
                                      display: 'inline-flex',
                                      alignItems: 'center',
                                      gap: '3px',
                                    }}
                                  >
                                    <AlertTriangle size={11} color="#991b1b" />
                                    Allergy Conflict: contains {conflicts.join(', ')}
                                  </span>
                                )}
                              </div>
                              <div style={{ fontSize: '0.68rem', color: '#716c62', display: 'flex', gap: '6px', marginTop: '2px', flexWrap: 'wrap' }}>
                                <span style={{ textTransform: 'capitalize' }}>{dish.type || 'Main'}</span>
                                {ageLabel(dish) && (
                                  <span style={{ color: '#065f46', fontWeight: 600 }}>• {ageLabel(dish)}</span>
                                )}
                                {dish.isTimeIntensive && <span style={{ color: '#d97706', fontWeight: 600 }}>• Extra Prep Time</span>}
                              </div>
                            </div>
                          </div>

                          <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap', justifyContent: 'flex-end' }}>
                            <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                              {dish.isBatch ? (
                                <strong style={{ fontSize: '0.74rem', color: '#1a1814' }}>{batchLabel(getDishServings(dish._id), dish.batchYield)}</strong>
                              ) : (
                                <>
                                  <span style={{ fontSize: '0.68rem', color: '#716c62' }}>Servings</span>
                                  <ServingsStepper value={getDishServings(dish._id)} onChange={(n) => setDishServings(dish._id, n)} />
                                </>
                              )}
                            </div>
                            {dish.allergens?.length > 0 && !conflicts && (
                              <span style={{ fontSize: '0.66rem', color: '#716c62' }}>
                                Allergens: {dish.allergens.join(', ')}
                              </span>
                            )}
                            <button
                              type="button"
                              onClick={() => removeFromCart(dish._id)}
                              style={{
                                background: 'none',
                                border: 'none',
                                color: '#b91c1c',
                                fontSize: '0.80rem',
                                cursor: 'pointer',
                                padding: '3px 6px',
                              }}
                              title="Remove dish"
                            >
                              ✕
                            </button>
                          </div>
                        </div>
                      );
                    })}
                </div>
              )}
            </div>

            {/* Limits & Rules Status */}
            <div
              style={{
                backgroundColor: '#ffffff',
                borderRadius: '4px',
                border: '1px solid var(--color-border, #ece7de)',
                padding: '14px 16px',
                boxShadow: 'none',
              }}
            >
              <h4 style={{ fontSize: '0.84rem', color: '#1a1814', margin: '0 0 10px', fontWeight: 700 }}>
                Menu Planning Guidelines
              </h4>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px', fontSize: '0.75rem' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '6px', color: totalDishes <= 7 ? '#059669' : '#b91c1c' }}>
                  <Check size={14} color={totalDishes <= 7 ? '#059669' : '#b91c1c'} strokeWidth={2.5} />
                  <span>
                    Total Dishes: {totalDishes}/7 {totalDishes > 7 && '(Limit exceeded)'}
                  </span>
                </div>
                <div
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: '6px',
                    color: timeIntensiveCount <= 2 ? '#059669' : '#b91c1c',
                  }}
                >
                  <Check size={14} color={timeIntensiveCount <= 2 ? '#059669' : '#b91c1c'} strokeWidth={2.5} />
                  <span>
                    Extra Prep Time: {timeIntensiveCount}/2 {timeIntensiveCount > 2 && '(Limit exceeded)'}
                  </span>
                </div>
              </div>
            </div>
          </div>

          {/* Right Summary Sidebar */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
            <div
              style={{
                backgroundColor: '#ffffff',
                borderRadius: '4px',
                border: '1px solid var(--color-border, #ece7de)',
                padding: '16px',
                boxShadow: 'none',
              }}
            >
              <h3 style={{ fontSize: '0.90rem', color: '#1a1814', margin: '0 0 12px', fontWeight: 700 }}>
                Menu Plan Summary
              </h3>

              <div
                style={{
                  fontSize: '0.74rem',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '8px',
                  marginBottom: '16px',
                  color: '#4a463e',
                }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                  <span style={{ color: '#716c62' }}>Date:</span>
                  <span style={{ fontWeight: 600 }}>
                    {cart.visitDate
                      ? new Date(cart.visitDate).toLocaleDateString(undefined, {
                          weekday: 'short',
                          month: 'short',
                          day: 'numeric',
                        })
                      : 'Not set'}
                  </span>
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline' }}>
                  <span style={{ color: '#716c62' }}>Time Preference:</span>
                  <span style={{ fontWeight: 600, textAlign: 'right' }}>
                    {visitPreference}
                    {linkedVisit?.arrivalWindow && /\d/.test(linkedVisit.arrivalWindow) && (
                      <span style={{ fontSize: '0.72rem', color: '#524d43', fontWeight: 500, marginLeft: '6px' }}>
                        ({formatArrivalWindow(linkedVisit.arrivalWindow)})
                      </span>
                    )}
                  </span>
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                  <span style={{ color: '#716c62' }}>Servings:</span>
                  <span style={{ fontWeight: 600 }}>
                    {servingsSummary({ dishes: cart.dishes.map((d) => ({ servings: getDishServings(d._id), isBatch: d.isBatch })), guests: cart.guests })}
                  </span>
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                  <span style={{ color: '#716c62' }}>Shopping:</span>
                  <span style={{ fontWeight: 600, textAlign: 'right' }}>
                    {cart.shoppingRequested ? 'Chef Missy shops (+AED 50)' : 'I’ll buy the ingredients'}
                  </span>
                </div>
                {cart.notes && (
                  <div style={{ marginTop: '4px', borderTop: '1px solid #ece7de', paddingTop: '6px' }}>
                    <span style={{ color: '#716c62', display: 'block', marginBottom: '2px' }}>Special Requests:</span>
                    <span style={{ fontStyle: 'italic', color: '#57534e' }}>"{cart.notes}"</span>
                  </div>
                )}
              </div>

              <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                <button
                  type="button"
                  onClick={handleConfirmReservation}
                  disabled={loading || cart.dishes.length === 0 || totalDishes > 7 || timeIntensiveCount > 2}
                  className={`btn-anim ${loading ? 'btn-submitting' : ''}`}
                  style={{
                    width: '100%',
                    height: '38px',
                    borderRadius: '4px',
                    backgroundColor: 'var(--color-primary, #2e3b12)',
                    color: '#ffffff',
                    border: 'none',
                    fontSize: '0.78rem',
                    fontWeight: 600,
                    cursor: loading || cart.dishes.length === 0 ? 'not-allowed' : 'pointer',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: '6px',
                    boxShadow: 'none',
                  }}
                >
                  {loading ? (
                    <>
                      <Loader2 size={14} style={{ animation: 'spin 1s linear infinite' }} />
                      <span>Submitting...</span>
                    </>
                  ) : (
                    <>
                      <span>Submit for Review</span>
                      <ArrowRight size={13} />
                    </>
                  )}
                </button>
                <p style={{ margin: '2px 0 0', fontSize: '0.7rem', color: '#716c62', lineHeight: 1.45 }}>
                  Your menu will be reviewed by Chef Missy. Your shopping list will be available once your menu is approved.
                </p>

                <button
                  type="button"
                  onClick={() => setActiveStep(2)}
                  className="btn-anim"
                  style={{
                    width: '100%',
                    height: '34px',
                    borderRadius: '4px',
                    backgroundColor: 'transparent',
                    color: '#4a463e',
                    border: '1px solid var(--color-border, #ece7de)',
                    fontSize: '0.74rem',
                    cursor: 'pointer',
                    fontWeight: 500,
                  }}
                >
                  &larr; Back
                </button>
              </div>
            </div>
          </div>
        </div>
      ) : (
        /* Steps 1 & 2: Form & Dish Catalogue Grid */
        <div className={`user-split-2col ${activeStep === 2 ? 'has-cart-dock' : ''}`}>
          {/* Left Column */}
          <div>
            {/* Step 1: Pack Your Box Details Form */}
            {activeStep === 1 ? (
              <div
                key="step-1"
                className="step-transition"
                style={{
                  backgroundColor: '#ffffff',
                  borderRadius: '6px',
                  border: '1px solid var(--color-border, #ece7de)',
                  padding: '22px 24px',
                  boxShadow: 'none',
                  marginBottom: '18px',
                }}
              >
                <h3
                  style={{
                    fontSize: '1.15rem',
                    color: 'var(--color-primary, #2e3b12)',
                    marginBottom: '16px',
                    fontFamily: 'var(--font-heading)',
                    fontWeight: 700,
                  }}
                >
                  Plan Your Menu
                </h3>

                {/* Date & Portions Row */}
                <div className="user-form-2col" style={{ marginBottom: '18px' }}>
                  <div>
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '5px' }}>
                      <label
                        style={{
                          fontSize: '0.76rem',
                          fontWeight: 600,
                          color: '#1a1814',
                          margin: 0,
                        }}
                      >
                        {reservationLocked ? 'Date' : 'Preferred Date *'}
                      </label>
                      {isDateMissing && (
                        <span
                          style={{
                            fontSize: '0.67rem',
                            fontWeight: 700,
                            color: '#b45309',
                            backgroundColor: '#fef3c7',
                            border: '1px solid #fcd34d',
                            padding: '1px 6px',
                            borderRadius: '3px',
                          }}
                        >
                          ⚠ Required — Missing
                        </span>
                      )}
                    </div>
                    {reservationLocked ? (
                      <LockedField>
                        {formatLocalDate(linkedVisit.visitDate, { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' })}
                      </LockedField>
                    ) : (
                    <>
                    <div style={{ position: 'relative' }}>
                      <CustomDatePicker
                        min={minBookableDate}
                        value={cart.visitDate || ''}
                        onChange={(e) => {
                          const val = e.target.value;
                          setError('');
                          updateCartDetails({ visitDate: val });
                          fetchVisitForDate(val);
                        }}
                        style={{
                          height: '36px',
                          border: isDateMissing
                            ? '1.5px solid #d97706'
                            : datePastError
                            ? '1.5px solid #dc2626'
                            : '1px solid var(--color-border, #ece7de)',
                          backgroundColor: isDateMissing ? '#fffbeb' : datePastError ? '#fef2f2' : '#ffffff',
                          fontSize: '0.80rem',
                        }}
                      />
                      {checkingDate && (
                        <div
                          style={{
                            position: 'absolute',
                            right: '10px',
                            top: '50%',
                            transform: 'translateY(-50%)',
                            display: 'flex',
                            alignItems: 'center',
                            gap: '4px',
                            fontSize: '0.68rem',
                            color: 'var(--color-primary, #2e3b12)',
                            pointerEvents: 'none',
                            backgroundColor: 'rgba(255, 255, 255, 0.9)',
                            padding: '1px 4px',
                            borderRadius: '3px',
                          }}
                        >
                          <Loader2 size={13} style={{ animation: 'spin 1s linear infinite' }} />
                          <span>Checking date...</span>
                        </div>
                      )}
                    </div>
                    {datePastError && (
                      <div style={{ fontSize: '0.69rem', color: '#dc2626', marginTop: '4px', fontWeight: 500 }}>
                        ⚠ {datePastError}
                      </div>
                    )}
                    <p style={{ margin: '6px 0 0', fontSize: '0.7rem', color: noSlotOpen ? '#b91c1c' : '#666053' }}>
                      Please select a date at least 48 hours in advance.
                    </p>
                    </>
                    )}
                  </div>

                  <div>
                    <label
                      style={{
                        fontSize: '0.76rem',
                        fontWeight: 600,
                        display: 'block',
                        marginBottom: '5px',
                        color: '#1a1814',
                      }}
                    >
                      Number of Servings *
                    </label>
                    <ServingsStepper size="lg" value={clampServings(cart.guests)} onChange={(n) => setStartingServings(n)} />
                    <p style={{ margin: '6px 0 0', fontSize: '0.7rem', color: '#666053', lineHeight: 1.35 }}>
                      {SERVINGS_NOTE} This applies to every dish; you can change each dish later.
                    </p>
                  </div>
                </div>

                {/* Time: fixed when Chef Missy set it, otherwise Morning / Afternoon */}
                {reservationLocked && hasValidAdminWindow ? (
                  <div style={{ marginBottom: '18px' }}>
                    <span style={{ display: 'block', marginBottom: '5px', fontSize: '0.76rem', fontWeight: 600, color: '#1a1814' }}>Time</span>
                    <LockedField>
                      {formatArrivalWindow(linkedVisit.arrivalWindow)}
                      {SLOT_LABEL[linkedVisit.arrivalWindow] ? ` (${SLOT_LABEL[linkedVisit.arrivalWindow].toLowerCase()})` : ''}
                    </LockedField>
                  </div>
                ) : (
                <div
                  style={{
                    marginBottom: '18px',
                    padding: '14px',
                    backgroundColor: isTimeslotMissing ? '#fffbeb' : '#fbf9f5',
                    borderRadius: '4px',
                    border: isTimeslotMissing ? '1.5px solid #d97706' : '1px solid var(--color-border, #ece7de)',
                    transition: 'all 0.15s ease',
                  }}
                >
                  <div className="cart-timeslot-header" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '8px', flexWrap: 'wrap', gap: '6px' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                      <Clock size={13} color={isTimeslotMissing ? '#d97706' : 'var(--color-primary, #2e3b12)'} />
                      <label
                        className="cart-timeslot-label"
                        style={{
                          fontSize: '0.76rem',
                          fontWeight: 600,
                          color: '#1a1814',
                          margin: 0,
                        }}
                      >
                        Preferred Time *
                      </label>
                      {isTimeslotMissing && (
                        <span
                          style={{
                            fontSize: '0.67rem',
                            fontWeight: 700,
                            color: '#b45309',
                            backgroundColor: '#fef3c7',
                            border: '1px solid #fcd34d',
                            padding: '1px 6px',
                            borderRadius: '3px',
                          }}
                        >
                          ⚠ Required — Choose Preference
                        </span>
                      )}
                    </div>
                    <span
                      className="cart-timeslot-badge"
                      style={{
                        fontSize: '0.70rem',
                        fontWeight: 700,
                        color: isTimeslotMissing ? '#92400e' : 'var(--color-primary, #2e3b12)',
                        backgroundColor: isTimeslotMissing ? '#fde68a' : '#ede8df',
                        padding: '2px 8px',
                        borderRadius: '3px',
                      }}
                    >
                      {isTimeslotMissing ? 'Pending Selection' : formattedTimeslotPreview}
                    </span>
                  </div>

                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px', marginTop: '6px' }}>
                    {['Morning', 'Afternoon'].map((period) => {
                      const isSelected = (formattedTimeslotPreview || '').toLowerCase() === period.toLowerCase();
                      const open = slotOpen(period);
                      return (
                        <button
                          key={period}
                          type="button"
                          disabled={!open}
                          title={open ? undefined : 'Less than 48 hours away'}
                          onClick={() => handlePreferenceChange(period)}
                          style={{
                            opacity: open ? 1 : 0.45,
                            padding: '10px 12px',
                            borderRadius: '4px',
                            border: isSelected ? '1.5px solid #2e3b12' : '1px solid var(--color-border, #ece7de)',
                            backgroundColor: isSelected ? '#f1f6ec' : '#ffffff',
                            color: isSelected ? '#2e3b12' : '#3c372f',
                            fontWeight: isSelected ? 700 : 500,
                            fontSize: '0.78rem',
                            cursor: open ? 'pointer' : 'not-allowed',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            gap: '8px',
                            transition: 'all 0.12s ease',
                          }}
                        >
                          <span
                            style={{
                              width: '12px',
                              height: '12px',
                              borderRadius: '50%',
                              border: isSelected ? '4px solid #2e3b12' : '1.5px solid #a8a296',
                              backgroundColor: '#ffffff',
                              display: 'inline-block',
                            }}
                          />
                          <span style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-start', lineHeight: 1.2 }}>
                            <span>{period}</span>
                            <span style={{ fontSize: '0.66rem', fontWeight: 500, color: '#716c62' }}>{SLOT_LABEL[period]}</span>
                          </span>
                        </button>
                      );
                    })}
                  </div>
                  <p style={{ margin: '8px 0 0', fontSize: '0.70rem', color: '#666053', lineHeight: 1.4 }}>
                    {noSlotOpen
                      ? 'Both time slots on this date are less than 48 hours away. Please choose a later date.'
                      : 'Please select the day and time slot agreed with Chef Missy.'}
                  </p>
                </div>
                )}
                {reservationLocked && (
                  <p style={{ margin: '-8px 0 18px', fontSize: '0.74rem', color: '#595043', lineHeight: 1.5 }}>
                    Chef Missy reserved this for you.{' '}
                    {bookingConfig?.whatsappLink ? (
                      <>
                        To change the date, cancel or ask a question,{' '}
                        <a href={bookingConfig.whatsappLink} target="_blank" rel="noopener noreferrer" style={{ color: 'var(--color-primary, #2e3b12)', fontWeight: 700 }}>
                          message her on WhatsApp
                        </a>
                        .
                      </>
                    ) : (
                      'To change the date, cancel or ask a question, please contact her.'
                    )}
                    {(waitingReservations.length > 1 || !requestsOff) && (
                      <>
                        {' '}
                        <button type="button" onClick={chooseAnotherDate} style={{ border: 'none', background: 'none', padding: 0, font: 'inherit', textDecoration: 'underline', color: 'var(--color-primary, #2e3b12)', cursor: 'pointer' }}>
                          {requestsOff ? 'Switch to another reservation' : 'Book an additional date'}
                        </button>
                      </>
                    )}
                  </p>
                )}

                {/* Special Requests */}
                <div style={{ marginBottom: '20px' }}>
                  <label
                    style={{
                      fontSize: '0.76rem',
                      fontWeight: 600,
                      display: 'block',
                      marginBottom: '3px',
                      color: '#1a1814',
                    }}
                  >
                    Special Requests
                  </label>
                  <p style={{ margin: '0 0 6px', fontSize: '0.70rem', color: '#666053', lineHeight: 1.4 }}>
                    Let us know if you’d like to request a dish not listed on the menu, avoid certain ingredients or have items prepared or packed separately.
                  </p>
                  <textarea
                    rows={3}
                    value={cart.notes || ''}
                    onChange={(e) => updateCartDetails({ notes: e.target.value })}
                    placeholder="Please pack the pasta and sauce separately."
                    style={{
                      width: '100%',
                      padding: '8px 10px',
                      borderRadius: '4px',
                      border: '1px solid var(--color-border, #ece7de)',
                      fontSize: '0.78rem',
                      boxShadow: 'none',
                      backgroundColor: '#ffffff',
                      color: '#1e1b16',
                      fontFamily: 'inherit',
                      resize: 'vertical',
                      outline: 'none',
                      boxSizing: 'border-box',
                    }}
                  />
                  {/* Optional shopping service */}
                  <label
                    style={{
                      display: 'flex',
                      alignItems: 'flex-start',
                      gap: '8px',
                      marginTop: '12px',
                      padding: '10px 12px',
                      borderRadius: '4px',
                      border: cart.shoppingRequested ? '1px solid #a7c484' : '1px solid var(--color-border, #ece7de)',
                      backgroundColor: cart.shoppingRequested ? '#f1f6ec' : '#fbf9f5',
                      cursor: 'pointer',
                    }}
                  >
                    <input
                      type="checkbox"
                      checked={Boolean(cart.shoppingRequested)}
                      onChange={(e) => updateCartDetails({ shoppingRequested: e.target.checked })}
                      style={{ marginTop: '2px' }}
                    />
                    <span>
                      <span style={{ display: 'block', fontSize: '0.78rem', fontWeight: 600, color: '#1a1814' }}>Please shop for me (+AED 50)</span>
                      <span style={{ display: 'block', fontSize: '0.70rem', color: '#666053', marginTop: '2px' }}>
                        You can buy the ingredients yourself or ask Chef Missy to shop for an extra AED 50.
                      </span>
                    </span>
                  </label>
                </div>

                <button
                  type="button"
                  onClick={() => {
                    if (!dateNeedsFixing()) setActiveStep(2);
                  }}
                  className="btn-anim"
                  style={{
                    height: '38px',
                    padding: '0 20px',
                    borderRadius: '4px',
                    backgroundColor: 'var(--color-primary, #2e3b12)',
                    color: '#ffffff',
                    border: 'none',
                    fontWeight: 600,
                    fontSize: '0.80rem',
                    cursor: 'pointer',
                    boxShadow: 'none',
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '6px',
                  }}
                >
                  <span>Proceed to Select Dishes</span>
                  <ArrowRight size={14} />
                </button>
              </div>
            ) : null}

            {/* Step 2 Content: Search & Catalogue Selection */}
            {activeStep === 2 && (
              <div key="step-2" className="step-transition">
                {/* Amber notification if dishes are missing in pre-scheduled box */}
                {isDishesMissing && (
                  <div
                    style={{
                      padding: '9px 12px',
                      backgroundColor: '#fffbeb',
                      border: '1.5px solid #d97706',
                      borderRadius: '4px',
                      color: '#92400e',
                      fontSize: '0.76rem',
                      marginBottom: '12px',
                      display: 'flex',
                      alignItems: 'center',
                      gap: '8px',
                    }}
                  >
                    <AlertTriangle size={15} color="#d97706" style={{ flexShrink: 0 }} />
                    <span>
                      <strong>Dishes Required:</strong> Chef Missy is waiting for your dish selections. Click any dish card below to add it to your menu plan (up to 7 dishes total).
                    </span>
                  </div>
                )}

                {/* Search bar inside Select Dishes */}
                <div
                  style={{
                    backgroundColor: '#ffffff',
                    border: '1px solid var(--color-border, #ece7de)',
                    borderRadius: '4px',
                    padding: '0 12px',
                    height: '36px',
                    display: 'flex',
                    alignItems: 'center',
                    gap: '8px',
                    marginBottom: '12px',
                    boxShadow: 'none',
                  }}
                >
                  <Search size={14} color="#716c62" />
                  <input
                    type="text"
                    placeholder="Search dishes, cuisines, or ingredients..."
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    style={{
                      border: 'none',
                      background: 'transparent',
                      outline: 'none',
                      fontSize: '0.78rem',
                      width: '100%',
                      color: '#1e1b16',
                    }}
                  />
                </div>

                {/* Filter pill buttons: wrap onto a second line on narrow screens so every tab (incl. Kids) stays visible */}
                <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap', marginBottom: '14px' }}>
                  {[
                    { key: 'all', label: `All Dishes (${dishes.length})` },
                    { key: 'main', label: 'Main' },
                    { key: 'side', label: 'Side' },
                    { key: 'soup', label: 'Soup' },
                    { key: 'dessert', label: 'Dessert' },
                    { key: 'kids', label: 'Kids' },
                    { key: 'favourites', label: `My Favourites (${favouriteIds.size})` },
                  ].map((tab) => {
                    const isActive = activeCat === tab.key;
                    return (
                      <button
                        key={tab.key}
                        type="button"
                        onClick={() => setActiveCat(tab.key)}
                        className="btn-anim"
                        style={{
                          padding: '5px 12px',
                          borderRadius: '3px',
                          border: `1px solid ${isActive ? 'var(--color-primary, #2e3b12)' : 'var(--color-border, #ece7de)'}`,
                          backgroundColor: isActive ? 'var(--color-primary, #2e3b12)' : '#ffffff',
                          color: isActive ? '#ffffff' : '#1e1b16',
                          fontSize: '0.72rem',
                          fontWeight: isActive ? 600 : 500,
                          cursor: 'pointer',
                          whiteSpace: 'nowrap',
                          boxShadow: 'none',
                        }}
                      >
                        {tab.label}
                      </button>
                    );
                  })}
                </div>

                {activeCat === 'kids' && (
                  <div style={{ margin: '-4px 0 12px' }}>
                    <AgeFilterChips value={selectedAges} onChange={setSelectedAges} />
                  </div>
                )}

                {/* Course Selection Cards Grid */}
                {fetchingDishes ? (
                  <div style={{ textAlign: 'center', padding: '40px 0', color: 'var(--color-text-muted, #716c62)', fontSize: '0.80rem' }}>
                    Loading dishes...
                  </div>
                ) : filteredDishes.length === 0 ? (
                  <div style={{ textAlign: 'center', padding: '40px 0', color: 'var(--color-text-muted, #716c62)', fontSize: '0.80rem' }}>
                    No dishes found matching your search.
                  </div>
                ) : (
                  <div key={activeCat + '_' + search + '_' + selectedAges.join()} className="course-grid-transition cart-dishes-grid">
                    {filteredDishes.map((dish) => {
                      const inCart = cart.dishes.some((d) => d._id === dish._id);
                      const dishConflict = getDishConflict(dish);
                      const blocked = !inCart && (totalDishes >= 7 || (dish.isTimeIntensive && timeIntensiveCount >= 2));
                      return (
                        <div
                          key={dish._id}
                          aria-disabled={blocked || undefined}
                          className="dish-card-anim cart-dish-card"
                          onClick={() => (inCart ? removeFromCart(dish._id) : addToCart(dish))}
                          style={{
                            backgroundColor: inCart ? (dishConflict ? '#fef2f2' : '#fbfaf6') : '#ffffff',
                            borderRadius: '4px',
                            border: inCart
                              ? (dishConflict ? '2px solid #ef4444' : '2px solid var(--color-primary, #2e3b12)')
                              : (dishConflict ? '1px solid #fca5a5' : '1px solid var(--color-border, #ece7de)'),
                            overflow: 'hidden',
                            display: 'flex',
                            flexDirection: 'column',
                            boxShadow: 'none',
                            cursor: blocked ? 'not-allowed' : 'pointer',
                            opacity: blocked ? 0.5 : 1,
                            position: 'relative',
                            transition: 'all 0.18s cubic-bezier(0.16, 1, 0.3, 1)',
                          }}
                          onMouseEnter={(e) => {
                            if (!inCart) e.currentTarget.style.borderColor = dishConflict ? '#f87171' : '#c5bea8';
                          }}
                          onMouseLeave={(e) => {
                            if (!inCart) e.currentTarget.style.borderColor = dishConflict ? '#fca5a5' : 'var(--color-border, #ece7de)';
                          }}
                        >
                          {/* Image Box */}
                          <div className="cart-dish-card-img-wrap" style={{ aspectRatio: '16 / 10', position: 'relative', backgroundColor: '#f5eee3' }}>
                            <img
                              src={dish.photoUrl || '/assets/dish-placeholder.svg'}
                              alt={dish.name}
                              style={{ width: '100%', height: '100%', objectFit: 'cover' }}
                              onError={(e) => {
                                e.target.src = '/assets/dish-placeholder.svg';
                              }}
                            />

                            {/* Eye Icon to View Details in Modal */}
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                setViewingDish(dish);
                              }}
                              title="View dish details"
                              className="cart-dish-eye-btn"
                              style={{
                                position: 'absolute',
                                top: '8px',
                                left: '8px',
                                width: '28px',
                                height: '28px',
                                padding: 0,
                                margin: 0,
                                borderRadius: '50%',
                                backgroundColor: 'rgba(255, 255, 255, 0.96)',
                                border: '1px solid #ece7de',
                                color: '#1e1b16',
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'center',
                                cursor: 'pointer',
                                boxShadow: 'none',
                                transition: 'all 0.12s ease',
                                lineHeight: 1,
                                boxSizing: 'border-box',
                                zIndex: 2,
                              }}
                              onMouseEnter={(e) => {
                                e.currentTarget.style.backgroundColor = '#ffffff';
                                e.currentTarget.style.transform = 'scale(1.08)';
                              }}
                              onMouseLeave={(e) => {
                                e.currentTarget.style.backgroundColor = 'rgba(255, 255, 255, 0.96)';
                                e.currentTarget.style.transform = 'scale(1)';
                              }}
                            >
                              <Eye size={14} color="#2e3b12" style={{ display: 'block', flexShrink: 0 }} />
                            </button>

                            {/* Save to Favourites */}
                            <button
                              type="button"
                              aria-label={favouriteIds.has(dish._id) ? 'Remove from Favourites' : 'Save to Favourites'}
                              title={favouriteIds.has(dish._id) ? 'Remove from Favourites' : 'Save to Favourites'}
                              onClick={(e) => {
                                e.stopPropagation();
                                toggleFavMutation.mutate({ dishId: dish._id, exists: favouriteIds.has(dish._id) });
                              }}
                              style={{
                                position: 'absolute',
                                top: '8px',
                                left: '42px',
                                width: '28px',
                                height: '28px',
                                padding: 0,
                                borderRadius: '50%',
                                backgroundColor: 'rgba(255, 255, 255, 0.96)',
                                border: '1px solid #ece7de',
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'center',
                                cursor: 'pointer',
                                zIndex: 2,
                              }}
                            >
                              <Heart
                                size={14}
                                color={favouriteIds.has(dish._id) ? '#c0392b' : '#2e3b12'}
                                fill={favouriteIds.has(dish._id) ? '#c0392b' : 'none'}
                                style={{ display: 'block' }}
                              />
                            </button>

                            {/* Selection Checkmark Indicator (Top Right) */}
                            <div
                              className={`cart-dish-check-btn ${inCart ? 'animate-pop-check' : ''}`}
                              key={inCart ? `checked-${dish._id}` : `plus-${dish._id}`}
                              style={{
                                position: 'absolute',
                                top: '8px',
                                right: '8px',
                                width: '28px',
                                height: '28px',
                                padding: 0,
                                margin: 0,
                                borderRadius: '50%',
                                backgroundColor: inCart ? 'var(--color-primary, #2e3b12)' : 'rgba(255, 255, 255, 0.96)',
                                color: inCart ? '#ffffff' : '#716c62',
                                border: inCart ? '2px solid var(--color-primary, #2e3b12)' : '1px solid #dcd5ca',
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'center',
                                boxShadow: inCart ? '0 2px 8px rgba(46, 59, 18, 0.25)' : 'none',
                                transition: 'all 0.18s cubic-bezier(0.16, 1, 0.3, 1)',
                                lineHeight: 1,
                                boxSizing: 'border-box',
                                zIndex: 2,
                              }}
                              title={inCart ? 'Added to your menu (click to remove)' : 'Click to add to your menu'}
                            >
                              {inCart ? (
                                <Check size={14} color="#ffffff" strokeWidth={3} style={{ display: 'block', flexShrink: 0 }} />
                              ) : (
                                <Plus size={14} color="#716c62" strokeWidth={2.4} style={{ display: 'block', flexShrink: 0 }} />
                              )}
                            </div>

                            {/* Time-Intensive Badge */}
                            {dish.isTimeIntensive && (
                              <span
                                className="cart-dish-time-badge"
                                style={{
                                  position: 'absolute',
                                  bottom: '6px',
                                  left: '6px',
                                  padding: '1.5px 6px',
                                  borderRadius: '2px',
                                  backgroundColor: 'rgba(180, 83, 9, 0.94)',
                                  color: '#ffffff',
                                  fontSize: '0.62rem',
                                  fontWeight: 600,
                                }}
                              >
                                Extra Prep Time
                              </span>
                            )}
                          </div>

                          {/* Card Content */}
                          <div className="cart-dish-card-body" style={{ padding: '14px 16px', display: 'flex', flexDirection: 'column', flex: 1 }}>
                            <div
                              style={{
                                display: 'flex',
                                justifyContent: 'space-between',
                                alignItems: 'flex-start',
                                gap: '6px',
                                marginBottom: '4px',
                              }}
                            >
                              <h4 className="cart-dish-card-title" style={{ fontSize: '0.86rem', color: '#1a1814', margin: 0, fontWeight: 700, lineHeight: 1.3 }}>
                                {dish.name}
                              </h4>
                              <span
                                className="cart-dish-card-type"
                                style={{
                                  fontSize: '0.62rem',
                                  padding: '1.5px 5px',
                                  borderRadius: '2px',
                                  backgroundColor: '#f5eee3',
                                  color: '#594f42',
                                  textTransform: 'capitalize',
                                  fontWeight: 600,
                                  flexShrink: 0,
                                }}
                              >
                                {dish.type === 'kids' ? 'Kids' : dish.type === 'dessert' ? 'Dessert' : dish.type === 'soup' ? 'Soup' : dish.type === 'side' ? 'Side' : 'Main'}
                              </span>
                            </div>

                            {/* Tags */}
                            <div style={{ display: 'flex', gap: '4px', marginBottom: '8px', flexWrap: 'wrap' }}>
                              {ageLabel(dish) && (
                                <span
                                  style={{
                                    fontSize: '0.62rem',
                                    padding: '1.5px 6px',
                                    borderRadius: '3px',
                                    backgroundColor: '#ecfdf5',
                                    color: '#065f46',
                                    border: '1px solid #a7f3d0',
                                    fontWeight: 600,
                                    display: 'inline-flex',
                                    alignItems: 'center',
                                    gap: '3px',
                                  }}
                                >
                                  {ageLabel(dish)}
                                </span>
                              )}
                              {dishConflict && (
                                <span
                                  style={{
                                    fontSize: '0.62rem',
                                    padding: '1px 5px',
                                    borderRadius: '2px',
                                    backgroundColor: '#fee2e2',
                                    color: '#991b1b',
                                    border: '1px solid #fca5a5',
                                    fontWeight: 600,
                                    display: 'inline-flex',
                                    alignItems: 'center',
                                    gap: '2px',
                                  }}
                                >
                                  <AlertTriangle size={9} color="#991b1b" />
                                  Allergy ({dishConflict.join(', ')})
                                </span>
                              )}
                              {dish.cuisineTags?.slice(0, 2).map((tag, i) => (
                                <span
                                  key={i}
                                  style={{
                                    fontSize: '0.62rem',
                                    padding: '1px 5px',
                                    borderRadius: '2px',
                                    backgroundColor: '#eff6ff',
                                    color: '#1e40af',
                                    fontWeight: 500,
                                  }}
                                >
                                  {tag}
                                </span>
                              ))}
                              {dish.spiceLevel && dish.spiceLevel !== 'none' && (
                                <span
                                  style={{
                                    fontSize: '0.62rem',
                                    padding: '1px 5px',
                                    borderRadius: '2px',
                                    backgroundColor: '#fef3c7',
                                    color: '#92400e',
                                    fontWeight: 500,
                                  }}
                                >
                                  {dish.spiceLevel} spice
                                </span>
                              )}
                            </div>

                            <p
                              style={{
                                fontSize: '0.73rem',
                                color: 'var(--color-text-muted, #716c62)',
                                lineHeight: 1.4,
                                margin: '0 0 10px',
                                flex: 1,
                                display: '-webkit-box',
                                WebkitLineClamp: 2,
                                WebkitBoxOrient: 'vertical',
                                overflow: 'hidden',
                              }}
                            >
                              {dish.description}
                            </p>

                            {/* Bottom Info Bar */}
                            <div
                              style={{
                                display: 'flex',
                                justifyContent: 'space-between',
                                alignItems: 'center',
                                fontSize: '0.68rem',
                                color: 'var(--color-text-muted, #716c62)',
                                paddingTop: '8px',
                                borderTop: '1px solid #f2ede4',
                              }}
                            >
                              <span />

                              <span
                                style={{
                                  fontSize: '0.68rem',
                                  fontWeight: 600,
                                  color: inCart ? 'var(--color-primary, #2e3b12)' : '#716c62',
                                }}
                              >
                                {inCart ? '✓ Selected' : '+ Select'}
                              </span>
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Right Column: "Your Selected Dishes" Selection Panel */}
          {/* Small screens, step 2: docked to the bottom like a shop cart; the bar opens the full list */}
          <div className={`split-side-sticky ${dockOpen ? 'cart-dock-open' : ''}`} style={{ display: 'flex', flexDirection: 'column', gap: '14px', minWidth: 0, maxWidth: '100%' }}>
            <div className="cart-dock-reveal">
            <div className="cart-dock-clip">
            <div
              id="selected-dishes-panel"
              className="cart-your-box-panel"
              style={{
                backgroundColor: '#ffffff',
                borderRadius: '4px',
                border: isDishesMissing ? '1.5px solid #d97706' : '1px solid var(--color-border, #ece7de)',
                padding: '16px',
                boxShadow: 'none',
                transition: 'border-color 0.15s ease',
                overflowX: 'hidden',
                boxSizing: 'border-box',
              }}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '8px' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                  <h3 style={{ fontSize: '0.90rem', color: '#1a1814', margin: 0, fontWeight: 700 }}>Your Selected Dishes</h3>
                </div>
                {isDishesMissing ? (
                  <span
                    style={{
                      fontSize: '0.67rem',
                      fontWeight: 700,
                      color: '#b45309',
                      backgroundColor: '#fef3c7',
                      border: '1px solid #fcd34d',
                      padding: '1px 6px',
                      borderRadius: '3px',
                    }}
                  >
                    ⚠ Required
                  </span>
                ) : cart.dishes.length > 0 ? (
                  <button
                    type="button"
                    onClick={clearCart}
                    style={{
                      background: 'none',
                      border: 'none',
                      fontSize: '0.70rem',
                      color: '#716c62',
                      textDecoration: 'underline',
                      cursor: 'pointer',
                    }}
                  >
                    Clear All
                  </button>
                ) : null}
              </div>

              <div style={{ marginBottom: '12px' }}>
                <span
                  style={{
                    fontSize: '0.74rem',
                    color: totalDishes > 7 ? '#b91c1c' : '#2e3b12',
                    display: 'block',
                    fontWeight: 700,
                  }}
                >
                  {totalDishes} of 7 dishes selected
                </span>
                <span
                  style={{
                    fontSize: '0.70rem',
                    color: timeIntensiveCount > 2 ? '#b91c1c' : '#666053',
                    display: 'block',
                    marginTop: '3px',
                    lineHeight: 1.35,
                  }}
                >
                  Choose up to 7 dishes, including up to 2 marked Extra Prep Time ({timeIntensiveCount}/2 selected).
                </span>
              </div>

              {cart.dishes.length === 0 ? (
                isDishesMissing ? (
                  <div
                    style={{
                      textAlign: 'center',
                      color: '#92400e',
                      backgroundColor: '#fffbeb',
                      border: '1px dashed #fcd34d',
                      borderRadius: '4px',
                      fontSize: '0.75rem',
                      padding: '14px 10px',
                      lineHeight: 1.4,
                      marginBottom: '12px',
                    }}
                  >
                    <strong>0 of 7 dishes selected</strong>
                    <div style={{ fontSize: '0.70rem', color: '#b45309', marginTop: '4px' }}>
                      Please click any dish card to add it to your menu plan.
                    </div>
                  </div>
                ) : (
                  <div style={{ textAlign: 'center', color: 'var(--color-text-muted, #716c62)', fontSize: '0.76rem', padding: '18px 0' }}>
                    No dishes selected yet. Click any dish card to add to your menu plan.
                  </div>
                )
              ) : (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', marginBottom: '14px' }}>
                  {[...cart.dishes]
                    .sort((a, b) => (getDishConflict(b) ? 1 : 0) - (getDishConflict(a) ? 1 : 0))
                    .map((dish) => {
                      const conflicts = getDishConflict(dish);
                      return (
                        <div
                          key={dish._id}
                          className="side-cart-item"
                          style={{
                            display: 'flex',
                            alignItems: 'center',
                            gap: '10px',
                            padding: '8px 10px',
                            borderRadius: '4px',
                            border: conflicts ? '1px solid #fca5a5' : '1px solid #ede8df',
                            backgroundColor: conflicts ? '#fef2f2' : '#fbf9f5',
                            transition: 'all 0.15s ease',
                          }}
                        >
                          <div style={{ width: '40px', height: '40px', borderRadius: '4px', overflow: 'hidden', flexShrink: 0 }}>
                            <img
                              src={dish.photoUrl || '/assets/dish-placeholder.svg'}
                              alt={dish.name}
                              style={{ width: '100%', height: '100%', objectFit: 'cover' }}
                              onError={(e) => {
                                e.target.src = '/assets/dish-placeholder.svg';
                              }}
                            />
                          </div>
                          <div style={{ flex: 1, minWidth: 0 }}>
                            <h5
                              style={{
                                fontSize: '0.78rem',
                                margin: 0,
                                whiteSpace: 'nowrap',
                                overflow: 'hidden',
                                textOverflow: 'ellipsis',
                                fontWeight: 600,
                                color: '#1a1814',
                              }}
                            >
                              {dish.name}
                            </h5>
                            <div style={{ display: 'flex', alignItems: 'center', gap: '4px', marginTop: '2px', flexWrap: 'wrap' }}>
                              <span style={{ fontSize: '0.67rem', color: 'var(--color-text-muted, #716c62)', textTransform: 'capitalize' }}>
                                {dish.type || 'Main'}
                              </span>
                              {ageLabel(dish) && (
                                <span
                                  style={{
                                    fontSize: '0.60rem',
                                    fontWeight: 600,
                                    color: '#065f46',
                                    backgroundColor: '#ecfdf5',
                                    border: '1px solid #a7f3d0',
                                    borderRadius: '2px',
                                    padding: '0 4px',
                                  }}
                                >
                                  {ageLabel(dish)}
                                </span>
                              )}
                              {conflicts && (
                                <span
                                  style={{
                                    fontSize: '0.60rem',
                                    fontWeight: 600,
                                    color: '#991b1b',
                                    backgroundColor: '#fee2e2',
                                    border: '1px solid #fca5a5',
                                    borderRadius: '2px',
                                    padding: '0 4px',
                                    display: 'inline-flex',
                                    alignItems: 'center',
                                    gap: '2px',
                                  }}
                                >
                                  <AlertTriangle size={9} color="#991b1b" />
                                  Allergy ({conflicts.join(', ')})
                                </span>
                              )}
                            </div>
                            <div style={{ display: 'flex', alignItems: 'center', gap: '6px', marginTop: '5px' }}>
                              {dish.isBatch ? (
                                <strong style={{ fontSize: '0.74rem', color: '#1a1814' }}>{batchLabel(getDishServings(dish._id), dish.batchYield)}</strong>
                              ) : (
                                <>
                                  <span style={{ fontSize: '0.64rem', color: '#716c62' }}>Servings</span>
                                  <ServingsStepper value={getDishServings(dish._id)} onChange={(n) => setDishServings(dish._id, n)} />
                                </>
                              )}
                            </div>
                          </div>
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              removeFromCart(dish._id);
                            }}
                            style={{
                              background: 'none',
                              border: 'none',
                              fontSize: '0.90rem',
                              color: conflicts ? '#b91c1c' : '#716c62',
                              cursor: 'pointer',
                              padding: '2px 5px',
                            }}
                            title="Remove from Menu"
                          >
                            &times;
                          </button>
                        </div>
                      );
                    })}
                </div>
              )}

              <button
                type="button"
                onClick={goToNextStep}
                disabled={loading}
                className="btn-anim cart-panel-next"
                style={{
                  width: '100%',
                  height: '38px',
                  borderRadius: '4px',
                  backgroundColor: 'var(--color-primary, #2e3b12)',
                  color: '#ffffff',
                  border: 'none',
                  fontSize: '0.78rem',
                  fontWeight: 600,
                  cursor: 'pointer',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: '6px',
                  boxShadow: 'none',
                }}
              >
                <span>{activeStep === 1 ? 'Select Dishes \u2192' : 'Review My Menu \u2192'}</span>
              </button>
            </div>
            </div>
            </div>

            <div className="cart-dock-bar">
              <button
                type="button"
                className="cart-dock-toggle"
                onClick={() => setDockOpen((v) => !v)}
                aria-expanded={dockOpen}
                aria-controls="selected-dishes-panel"
              >
                <span style={{ minWidth: 0 }}>
                  <strong>Your Selected Dishes</strong>
                  <span>
                    {totalDishes} of 7 {'\u00b7'} {dockOpen ? 'Hide list' : 'Show list'}
                  </span>
                </span>
                <ChevronUp className="cart-dock-chevron" size={16} color="#595043" aria-hidden="true" />
              </button>
              <button type="button" className="cart-dock-next" onClick={goToNextStep} disabled={loading || totalDishes === 0}>
                Review My Menu
              </button>
            </div>
          </div>
        </div>
      )}
        </>
      )}

      {/* DISH DETAILS DIALOG BOX MODAL */}
      {viewingDish &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            style={{
              position: 'fixed',
              top: 0,
              left: 0,
              right: 0,
              bottom: 0,
              backgroundColor: 'rgba(0, 0, 0, 0.45)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              zIndex: 9999,
              padding: '16px',
            }}
            onClick={() => setViewingDish(null)}
          >
          <div
            style={{
              backgroundColor: '#ffffff',
              borderRadius: '6px',
              border: '1px solid var(--color-border, #ece7de)',
              width: '100%',
              maxWidth: '560px',
              maxHeight: '88vh',
              display: 'flex',
              flexDirection: 'column',
              boxShadow: 'none',
              overflow: 'hidden',
            }}
            onClick={(e) => e.stopPropagation()}
          >
            {/* Modal Header */}
            <div
              style={{
                padding: '12px 18px',
                borderBottom: '1px solid var(--color-border, #ece7de)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                backgroundColor: '#fbf9f5',
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px', minWidth: 0 }}>
                <h3
                  style={{
                    margin: 0,
                    fontSize: '1.05rem',
                    color: 'var(--color-primary, #2e3b12)',
                    fontFamily: 'var(--font-heading)',
                    fontWeight: 700,
                    whiteSpace: 'nowrap',
                    overflow: 'hidden',
                    textOverflow: 'ellipsis',
                  }}
                >
                  {viewingDish.name}
                </h3>
                <span
                  style={{
                    fontSize: '0.64rem',
                    padding: '2px 7px',
                    borderRadius: '3px',
                    backgroundColor: '#f5eee3',
                    color: '#594f42',
                    textTransform: 'capitalize',
                    fontWeight: 600,
                    flexShrink: 0,
                  }}
                >
                  {viewingDish.type || 'Main'}
                </span>
                {ageLabel(viewingDish) && (
                  <span
                    style={{
                      fontSize: '0.64rem',
                      padding: '2px 7px',
                      borderRadius: '3px',
                      backgroundColor: '#ecfdf5',
                      color: '#065f46',
                      border: '1px solid #a7f3d0',
                      fontWeight: 600,
                      flexShrink: 0,
                    }}
                  >
                    {ageLabel(viewingDish)}
                  </span>
                )}
              </div>
              <button
                type="button"
                onClick={() => setViewingDish(null)}
                style={{
                  background: 'none',
                  border: 'none',
                  fontSize: '1.25rem',
                  cursor: 'pointer',
                  color: '#716c62',
                  padding: '2px 6px',
                  lineHeight: 1,
                }}
              >
                &times;
              </button>
            </div>

            {/* Modal Scrollable Body with Defined Sections */}
            <div
              style={{
                padding: '16px 18px',
                overflowY: 'auto',
                flex: 1,
                display: 'flex',
                flexDirection: 'column',
                gap: '16px',
              }}
            >
              {/* Section 1: Hero Image */}
              <div
                style={{
                  position: 'relative',
                  height: '180px',
                  borderRadius: '4px',
                  overflow: 'hidden',
                  backgroundColor: '#f5eee3',
                }}
              >
                <img
                  src={viewingDish.photoUrl || '/assets/dish-placeholder.svg'}
                  alt={viewingDish.name}
                  style={{ width: '100%', height: '100%', objectFit: 'cover' }}
                  onError={(e) => {
                    e.target.src = '/assets/dish-placeholder.svg';
                  }}
                />
                {viewingDish.isTimeIntensive && (
                  <span
                    style={{
                      position: 'absolute',
                      bottom: '8px',
                      left: '8px',
                      padding: '2px 8px',
                      borderRadius: '3px',
                      backgroundColor: 'rgba(180, 83, 9, 0.94)',
                      color: '#ffffff',
                      fontSize: '0.66rem',
                      fontWeight: 600,
                    }}
                  >
                    Extra Prep Time
                  </span>
                )}
              </div>

              {/* Section 2: About this dish */}
              {viewingDish.description && (
                <div>
                  <h4
                    style={{
                      fontSize: '0.78rem',
                      textTransform: 'uppercase',
                      letterSpacing: '0.04em',
                      color: 'var(--color-primary, #2e3b12)',
                      margin: '0 0 6px',
                      fontWeight: 700,
                    }}
                  >
                    About this dish
                  </h4>
                  <p style={{ margin: 0, fontSize: '0.77rem', color: '#4a463e', lineHeight: 1.5 }}>
                    {viewingDish.description}
                  </p>
                </div>
              )}

              {/* Section 3: Dietary & Flavour Profile */}
              <div>
                <h4
                  style={{
                    fontSize: '0.78rem',
                    textTransform: 'uppercase',
                    letterSpacing: '0.04em',
                    color: 'var(--color-primary, #2e3b12)',
                    margin: '0 0 8px',
                    fontWeight: 700,
                  }}
                >
                  Dietary & Flavour Profile
                </h4>
                <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
                  {viewingDish.cuisineTags?.map((tag, i) => (
                    <span
                      key={i}
                      style={{
                        fontSize: '0.68rem',
                        padding: '2px 8px',
                        borderRadius: '3px',
                        backgroundColor: '#eff6ff',
                        border: '1px solid #dbeafe',
                        color: '#1e40af',
                        fontWeight: 600,
                      }}
                    >
                      {tag}
                    </span>
                  ))}
                  {viewingDish.dietaryTags?.map((d, i) => (
                    <span
                      key={i}
                      style={{
                        fontSize: '0.68rem',
                        padding: '2px 8px',
                        borderRadius: '3px',
                        backgroundColor: '#ecfdf5',
                        border: '1px solid #a7f3d0',
                        color: '#065f46',
                        fontWeight: 600,
                      }}
                    >
                      {d}
                    </span>
                  ))}
                  {viewingDish.spiceLevel && viewingDish.spiceLevel !== 'none' && (
                    <span
                      style={{
                        fontSize: '0.68rem',
                        padding: '2px 8px',
                        borderRadius: '3px',
                        backgroundColor: '#fef3c7',
                        border: '1px solid #fde68a',
                        color: '#92400e',
                        fontWeight: 600,
                      }}
                    >
                      Spice: {viewingDish.spiceLevel}
                    </span>
                  )}
                </div>
              </div>

              {/* Section 4: Allergen Information */}
              <div>
                <h4
                  style={{
                    fontSize: '0.78rem',
                    textTransform: 'uppercase',
                    letterSpacing: '0.04em',
                    color: 'var(--color-primary, #2e3b12)',
                    margin: '0 0 8px',
                    fontWeight: 700,
                  }}
                >
                  Allergen Information
                </h4>
                {viewingDish.allergens && viewingDish.allergens.length > 0 ? (
                  <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
                    {viewingDish.allergens.map((alg) => {
                      const isConflict = isClientAllergen(alg);
                      return (
                        <span
                          key={alg}
                          style={{
                            fontSize: '0.68rem',
                            padding: '2px 8px',
                            borderRadius: '3px',
                            backgroundColor: isConflict ? '#fee2e2' : '#fbf9f5',
                            border: `1px solid ${isConflict ? '#fca5a5' : '#ede8df'}`,
                            color: isConflict ? '#991b1b' : '#57534e',
                            fontWeight: isConflict ? 700 : 500,
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: '4px',
                          }}
                        >
                          {isConflict && <AlertTriangle size={11} color="#991b1b" />}
                          {alg}
                        </span>
                      );
                    })}
                  </div>
                ) : (
                  <span style={{ fontSize: '0.72rem', color: '#15803d', fontWeight: 500 }}>
                    No declared allergens.
                  </span>
                )}
              </div>

              {/* Section 5: Key Ingredients (names only) + freezer label */}
              <KeyIngredients ingredients={viewingDish.ingredients || []} compact />
              {FREEZER_LABELS[viewingDish.freezerLabel] && (
                <p style={{ margin: 0, fontSize: '0.74rem', color: '#716c62', lineHeight: 1.5 }}>{FREEZER_LABELS[viewingDish.freezerLabel]}</p>
              )}
            </div>

            {/* Modal Footer Actions */}
            <div
              style={{
                padding: '12px 18px',
                borderTop: '1px solid var(--color-border, #ece7de)',
                backgroundColor: '#fbf9f5',
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                gap: '10px',
              }}
            >
              <button
                type="button"
                onClick={() => {
                  const isCurrentlyIn = cart.dishes.some((d) => d._id === viewingDish._id);
                  if (isCurrentlyIn) {
                    removeFromCart(viewingDish._id);
                  } else {
                    addToCart(viewingDish);
                  }
                }}
                style={{
                  padding: '7px 16px',
                  borderRadius: '4px',
                  backgroundColor: cart.dishes.some((d) => d._id === viewingDish._id) ? '#ffffff' : 'var(--color-primary, #2e3b12)',
                  color: cart.dishes.some((d) => d._id === viewingDish._id) ? 'var(--color-primary, #2e3b12)' : '#ffffff',
                  border: cart.dishes.some((d) => d._id === viewingDish._id) ? '1px solid var(--color-primary, #2e3b12)' : 'none',
                  fontSize: '0.78rem',
                  fontWeight: 600,
                  cursor: 'pointer',
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '6px',
                }}
              >
                {cart.dishes.some((d) => d._id === viewingDish._id) ? '✓ Selected' : '+ Select'}
              </button>

              <button
                type="button"
                onClick={() => setViewingDish(null)}
                style={{
                  padding: '7px 16px',
                  borderRadius: '4px',
                  border: '1px solid #dcd5ca',
                  backgroundColor: '#ffffff',
                  color: '#4a463e',
                  fontSize: '0.78rem',
                  fontWeight: 600,
                  cursor: 'pointer',
                }}
              >
                Close
              </button>
            </div>
          </div>
        </div>,
        document.body
      )}
    </div>
  );
}
