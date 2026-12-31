import { Routes } from '@angular/router';
import { HomeComponent } from '../pages/home/home.component';
import { ArticleComponent } from '../pages/article/article.component';
import {
  canDeactivateFnEditor,
  isLogedInFn,
  isArticlePathExist,
} from './routes.guard';
import redirectRoutes from './redirect';

export const routes: Routes = [
  ...redirectRoutes,
  {
    path: '',
    component: HomeComponent,
  },

  {
    path: 'blog/:paramArticleId',
    // Not lazy: Angular 17 would drop the server HTML of the article and render it again
    component: ArticleComponent,
    canActivate: [isArticlePathExist],
  },
  {
    path: 'user',
    loadComponent: () =>
      import('../pages/auth/auth.component').then(
        (m) => m.AuthComponent
      ),
  },
  {
    path: 'admin',
    loadComponent: () =>
      import('../pages/admin-panel/admin-panel.component').then(
        (m) => m.AdminPanelComponent
      ),
    canActivate: [isLogedInFn],
  },
  {
    path: 'admin/new-article',
    loadComponent: () =>
      import('../pages/new-article-admin/new-article-admin.component').then(
        (m) => m.NewArticleAdminComponent
      ),
    canDeactivate: [canDeactivateFnEditor],
    canActivate: [isLogedInFn],
  },
  {
    path: 'admin/node/:paramNodeId',
    loadComponent: () =>
      import('../pages/article-admin/article-admin.component').then(
        (m) => m.ArticleAdminComponent
      ),
    canDeactivate: [canDeactivateFnEditor],
    canActivate: [isLogedInFn],
  },
  {
    path: '**',
    loadComponent: () =>
      import('../pages/not-found/not-found.component').then(
        (m) => m.NotFoundComponent
      ),
  },
];
