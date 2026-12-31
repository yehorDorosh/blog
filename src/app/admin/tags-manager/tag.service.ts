import { HttpClient } from '@angular/common/http';
import {
  Injectable,
  PLATFORM_ID,
  TransferState,
  inject,
  makeStateKey,
  signal,
} from '@angular/core';
import { isPlatformServer } from '@angular/common';
import {
  Tags,
  Tag,
  FireBaseResponse,
  GetTagsResponse,
  TranslatableContent,
} from '../../blog/blog.model';
import { environment } from '../../../environments/environment';
import { UserService } from '../../user/user.service';
import { CONTENT_SOURCE } from '../../blog/content-source';
import { ContentRefreshService } from '../../blog/content-refresh.service';

const TAGS_KEY = makeStateKey<Tags>('tags');

@Injectable({
  providedIn: 'root',
})
export class TagService {
  httpClient = inject(HttpClient);
  userService = inject(UserService);
  private contentRefresh = inject(ContentRefreshService);
  private contentSource = inject(CONTENT_SOURCE, { optional: true });
  private transferState = inject(TransferState);
  private isServer = isPlatformServer(inject(PLATFORM_ID));

  tagsList = signal<Tags>([]);

  /** Tags for visitors, from the site's own server. */
  loadTags() {
    if (this.isServer) {
      if (!this.contentSource) return;
      this.tagsList.set(this.contentSource.tags);
      this.transferState.set(TAGS_KEY, this.contentSource.tags);
      return;
    }

    const transferred = this.transferState.get(TAGS_KEY, null);
    if (transferred) {
      this.transferState.remove(TAGS_KEY);
      this.tagsList.set(transferred);
      return;
    }

    this.httpClient.get<Tags>('/api/tags').subscribe({
      next: (tags) => this.tagsList.set(tags),
      error: (error) => console.error(error),
    });
  }

  /** Tags for the admin panel, straight from Firebase. */
  getTags(cb?: () => void) {
    const subscription = this.httpClient
      .get<GetTagsResponse>(
        `${
          environment.fireBase.apiUrl
        }/tags.json?&cache=${new Date().getTime()}`
      )
      .subscribe({
        next: (response) => {
          if (!response) {
            this.tagsList.set([]);
            return;
          }

          const tags: Tag[] = Object.keys(response).flatMap((localId) =>
            Object.keys(response[localId]).map((tagId) => ({
              id: tagId,
              userId: localId,
              label: response[localId][tagId].label,
            }))
          );
          this.tagsList.set(tags);
          if (cb) cb();
        },
        error: (error) => {
          console.error(error);
        },
      });
  }

  addTag(tag: TranslatableContent) {
    const subscription = this.httpClient
      .post<FireBaseResponse>(
        `${environment.fireBase.apiUrl}/tags/${
          this.userService.user()?.localId
        }.json?auth=${this.userService.getToken}`,
        { label: tag }
      )
      .subscribe({
        next: (response) => {
          if (!environment.production) console.log('Tag added', response);
          this.contentRefresh.refresh();
          this.getTags();
        },
        error: (error) => {
          console.error(error);
        },
      });
  }

  editTag(tag: Tag) {
    const subscription = this.httpClient
      .patch(
        `${environment.fireBase.apiUrl}/tags/${tag.userId}/${tag.id}.json?auth=${this.userService.getToken}`,
        { label: tag.label }
      )
      .subscribe({
        next: (response) => {
          if (!environment.production) console.log('Tag edited', response);
          this.contentRefresh.refresh();
          this.getTags();
        },
        error: (error) => {
          console.error(error);
        },
      });
  }

  deleteTag(tagId: string) {
    const userId = this.tagsList().find((tag) => tag.id === tagId)?.userId;

    if (!userId) return;

    const subscription = this.httpClient
      .delete(
        `${environment.fireBase.apiUrl}/tags/${userId}/${tagId}.json?auth=${this.userService.getToken}`
      )
      .subscribe({
        next: (response) => {
          if (!environment.production) console.log('Tag deleted', response);
          this.contentRefresh.refresh();
          this.getTags();
        },
        error: (error) => {
          console.error(error);
        },
      });
  }
}
