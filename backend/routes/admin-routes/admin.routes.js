const express = require('express');
const router = express.Router();
const dishAdminController = require('../../controllers/admin-controllers/dish.controller');
const shoppingListController = require('../../controllers/admin-controllers/shoppingList.controller');
const clientController = require('../../controllers/admin-controllers/client.controller');
const ingredientController = require('../../controllers/admin-controllers/ingredient.controller');
const allergenController = require('../../controllers/admin-controllers/allergen.controller');
const settingsController = require('../../controllers/admin-controllers/settings.controller');
const analyticsController = require('../../controllers/admin-controllers/analytics.controller');
const uploadController = require('../../controllers/shared/upload.controller');
const upload = require('../../middleware/upload.middleware');
const { authorize } = require('../../middleware/auth.middleware');

// RBAC: every admin endpoint is admin-only
const admin = authorize('admin');


const Dish = require('../../models/shared/Dish');

// Middleware to preload dish for dynamic dish-name folder upload
const loadDishForUpload = async (req, res, next) => {
  try {
    if (req.params.id) {
      const dish = await Dish.findById(req.params.id);
      if (dish) req.dish = dish;
    }
    next();
  } catch (err) {
    next(err);
  }
};

// Dish management
router.get('/dishes', admin, dishAdminController.getAllDishesAdmin);
router.post('/dishes/bulk-import', admin, dishAdminController.bulkImportDishes);
router.patch('/dishes/bulk-status', admin, dishAdminController.bulkUpdateDishStatus);
router.post('/dishes', admin, dishAdminController.createDish);
router.get('/dishes/:id', admin, dishAdminController.getDishByIdAdmin);
router.put('/dishes/:id', admin, dishAdminController.updateDish);
router.delete('/dishes/:id', admin, dishAdminController.deleteDish);
router.post('/dishes/:id/photos', admin, loadDishForUpload, upload.array('photos', 3), dishAdminController.updateDishPhotos);
router.post('/dishes/:id/photo', admin, loadDishForUpload, upload.array('photos', 3), dishAdminController.updateDishPhotos);

// Category management
router.get('/categories', admin, dishAdminController.getCategories);
router.post('/categories', admin, dishAdminController.createCategory);
router.put('/categories/:id', admin, dishAdminController.updateCategory);
router.delete('/categories/:id', admin, dishAdminController.deleteCategory);

// Master Ingredients management (PRD § 19, 28, 38)
router.get('/ingredients', admin, ingredientController.getIngredients);
router.post('/ingredients', admin, ingredientController.createIngredient);
router.put('/ingredients/:id', admin, ingredientController.updateIngredient);
router.delete('/ingredients/:id', admin, ingredientController.deleteIngredient);

// Master Allergens management (PRD § 7, 28, 38)
router.get('/allergens', admin, allergenController.getAllergens);
router.post('/allergens', admin, allergenController.createAllergen);
router.put('/allergens/:id', admin, allergenController.updateAllergen);
router.delete('/allergens/:id', admin, allergenController.deleteAllergen);

// Visits & Shopping list management
router.get('/visits', admin, clientController.getAllVisits);
router.post('/visits/schedule', admin, clientController.scheduleVisitForClient);
router.patch('/visits/:id/status', admin, clientController.updateVisitStatus);
router.get('/visits/:id/menu', admin, clientController.getVisitMenu);
router.put('/visits/:id/menu', admin, clientController.adjustVisitRecipes);
router.get('/visits/:id/shopping-list', admin, shoppingListController.getVisitShoppingList);
router.patch('/visits/:id/shopping-list', admin, shoppingListController.updateVisitShoppingList);
router.post('/visits/:id/shopping-list/regenerate', admin, shoppingListController.regenerateVisitShoppingList);
router.post('/visits/:id/shopping-list/copy', admin, shoppingListController.copyShoppingListFromVisit);
router.post('/visits/:id/shopping-list/share', admin, clientController.shareShoppingListWithClient);
router.post('/visits/:id/confirm-and-share', admin, clientController.confirmAndShareVisit);
router.patch('/visits/:id/change-requests/:requestId', admin, clientController.updateChangeRequest);
router.post('/visits/:id/change-requests/:requestId/decision', admin, clientController.decideDateRequest);
router.post('/shopping-list/multi', admin, shoppingListController.getCombinedMultiVisitShoppingList);

// Client allergy profiles & client management (PRD § 32)
router.get('/clients', admin, clientController.getClientAllergyProfiles);
router.get('/clients/:id/profile', admin, clientController.getClientProfile);
router.get('/clients/:id/favourites', admin, clientController.getClientFavourites);
router.get('/clients/:id/visits', admin, clientController.getClientVisits);
router.get('/clients/:id', admin, clientController.getClientDetail);
router.put('/clients/:id/private-notes', admin, clientController.updateClientPrivateNotes);
router.patch('/clients/:id/status', admin, clientController.updateClientStatus);

// Standalone image upload helper
router.post('/upload', admin, upload.single('photo'), uploadController.uploadPhoto);
router.post('/upload-multiple', admin, upload.array('photos', 3), (req, res) => {
  if (!req.files || req.files.length === 0) {
    return res.status(400).json({ message: 'No files provided.' });
  }
  const photoUrls = req.files.map((f) => `/uploads/dishes/${f.filename}`);
  return res.status(201).json({
    message: 'Files uploaded successfully.',
    photoUrls,
  });
});

// Settings & Diagnostic tools (PRD § 26, 28 #10, 49)
router.get('/settings', admin, settingsController.getSettings);
router.put('/settings/profile', admin, settingsController.updateAdminProfile);
router.post('/settings/test-email', admin, settingsController.sendTestEmail);
router.put('/settings/booking', admin, settingsController.updateBookingSettings);

// Analytics & Dashboard aggregations
router.get('/analytics/stats', admin, analyticsController.getStats);
router.get('/analytics/trends', admin, analyticsController.getTrends);
router.get('/analytics/popular-dishes', admin, analyticsController.getPopularDishes);
router.get('/analytics/recent-submissions', admin, analyticsController.getRecentSubmissions);
router.get('/analytics/dietary-preferences', admin, analyticsController.getDietaryPreferences);
router.get('/analytics/dashboard', admin, analyticsController.getDashboardAnalytics);

module.exports = router;
