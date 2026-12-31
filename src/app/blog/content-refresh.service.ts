import { HttpClient, HttpHeaders } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { UserService } from '../user/user.service';

/** Makes the server reload its copy of the content after an edit in the admin panel. */
@Injectable({
  providedIn: 'root',
})
export class ContentRefreshService {
  private httpClient = inject(HttpClient);
  private userService = inject(UserService);

  /** Never rejects: without it the server picks up the edit within a minute. */
  async refresh(): Promise<void> {
    const headers = new HttpHeaders().set(
      'Authorization',
      `Bearer ${this.userService.getToken}`
    );
    try {
      await firstValueFrom(
        this.httpClient.post('/api/content/refresh', null, { headers })
      );
    } catch (error) {
      console.error('Content refresh error', error);
    }
  }
}
