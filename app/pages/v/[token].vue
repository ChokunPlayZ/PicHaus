<template>
    <div class="min-h-screen" style="background: var(--bg-page);">
        <!-- Initial Loading/Auth State -->
        <div v-if="!isAuthenticated" class="min-h-screen flex items-center justify-center p-4">
            <div class="rounded-2xl p-8 max-w-md w-full"
                style="background: var(--surface-1); border: 1px solid var(--separator); box-shadow: var(--shadow-xl);">
                <div class="text-center mb-8">
                    <img v-if="linkData?.data?.logoImageId" :src="`/api/assets/logo/${linkData.data.logoImageId}`"
                        alt="Logo" class="h-12 max-w-[180px] object-contain mx-auto mb-2" />
                    <h1 v-else class="text-3xl font-bold mb-2" style="color: var(--text-1);">{{ linkData?.data?.logoText || '📸 PicHaus' }}</h1>
                    <div v-if="loading" class="flex justify-center">
                        <div class="w-6 h-6 rounded-full border-2 animate-spin"
                            style="border-color: var(--separator); border-top-color: var(--accent);"></div>
                    </div>
                    <p v-else-if="error" style="color: var(--error);">{{ error }}</p>
                    <p v-else class="text-sm" style="color: var(--text-2);">
                        {{ pageTitle }}
                        <span v-if="ownerName" class="block text-xs mt-1" style="color: var(--text-3);">{{ t('by') }} {{ ownerName }}</span>
                    </p>
                </div>

                <div v-if="!loading && !error && requiresPassword">
                    <form @submit.prevent="handleAccess" class="space-y-4">
                        <div>
                            <label class="block text-sm font-medium mb-1.5" style="color: var(--text-2);">{{ t('passwordRequired') }}</label>
                            <input v-model="password" type="password" required :placeholder="t('passwordPlaceholder')"
                                class="w-full px-3.5 py-2.5 text-sm rounded-xl transition"
                                style="background: var(--surface-2); border: 1px solid var(--separator); color: var(--text-1); outline: none;"
                                @focus="($event.target as HTMLElement).style.borderColor = 'var(--accent)'; ($event.target as HTMLElement).style.boxShadow = '0 0 0 3px rgba(var(--accent-rgb), 0.15)'"
                                @blur="($event.target as HTMLElement).style.borderColor = 'var(--separator)'; ($event.target as HTMLElement).style.boxShadow = 'none'" />
                        </div>

                        <button type="submit" :disabled="saving"
                            class="w-full py-2.5 rounded-full text-sm font-semibold transition disabled:opacity-50"
                            style="background: var(--accent); color: var(--accent-text);"
                            @mouseover="!saving && (($event.currentTarget as HTMLElement).style.background = 'var(--accent-hover)')"
                            @mouseout="($event.currentTarget as HTMLElement).style.background = 'var(--accent)'">
                            {{ saving ? t('unlocking') : t('viewAccess') }}
                        </button>
                    </form>
                </div>
            </div>
        </div>

        <!-- Authenticated Content -->
        <div v-else class="px-4 sm:px-6 lg:px-8 pt-8 sm:pt-12 pb-4 sm:pb-8">

            <!-- Group View -->
            <div v-if="viewMode === 'group'">
                <div class="text-center mb-12">
                    <p class="eyebrow mb-3">Shared collection</p>
                    <h1 class="display-title text-4xl sm:text-6xl mb-3" style="color: var(--text-1);">{{ groupTitle }}</h1>
                    <p v-if="groupDescription" class="text-base max-w-2xl mx-auto" style="color: var(--text-2);">{{ groupDescription }}</p>
                    <div class="mt-2 text-sm" style="color: var(--text-3);">{{ t('collectionBy').replace('{owner}', ownerName || '') }}</div>
                    <div class="mt-6 flex flex-wrap items-center justify-center gap-3">
                        <button @click="viewAllGroupPhotos"
                            class="px-6 py-2.5 rounded-full text-sm font-semibold transition inline-flex items-center gap-2"
                            style="background: var(--accent); color: var(--accent-text);"
                            @mouseover="($event.currentTarget as HTMLElement).style.background = 'var(--accent-hover)'"
                            @mouseout="($event.currentTarget as HTMLElement).style.background = 'var(--accent)'">
                            <Icon name="lucide:image" class="h-4 w-4" :stroke-width="2" />
                            {{ t('viewAllPictures') }}
                        </button>
                        <button v-if="faceSearchEnabled" @click="toggleFaceSearch" :aria-pressed="showFaceSearch"
                            class="px-6 py-2.5 rounded-full text-sm font-semibold transition inline-flex items-center gap-2"
                            :style="showFaceSearch
                                ? 'background: var(--accent); color: var(--accent-text);'
                                : 'background: var(--surface-2); color: var(--text-1); border: 1px solid var(--separator);'">
                            <Icon name="lucide:scan-face" class="h-4 w-4" :stroke-width="2" />
                            {{ t('searchByFace') }}
                        </button>
                    </div>
                </div>

                <FaceSearch v-if="showFaceSearch && faceSearchEnabled" ref="faceSearchRef" :album-ids="faceSearchAlbumIds"
                    :favorited-map="favoritesMap" scale-to-viewport @toggle-favorite="toggleFavorite($event)"
                    @results-change="faceSearchHasResults = $event" />

                <div v-if="!faceSearchHasResults" class="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3">
                    <AlbumCard
                        v-for="album in groupAlbums"
                        :key="album.id"
                        :album="album"
                        :photo-count="album.photoCount"
                        @click="openAlbum(album)"
                    />
                </div>
            </div>

            <!-- All Group Photos View -->
            <div v-else-if="viewMode === 'all-group-photos'">
                <!-- Header -->
                <div
                    class="pt-4 sm:pt-0 mb-6 sm:mb-8 flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
                    <div class="text-left md:text-left">
                        <div class="mb-2">
                            <button @click="unloadFavorites(); viewMode = 'group'"
                                class="flex items-center gap-1 text-sm px-3 py-1 rounded-full transition"
                                style="background: var(--surface-2); color: var(--text-2); border: 1px solid var(--separator);"
                                @mouseover="($event.currentTarget as HTMLElement).style.background = 'var(--surface-3)'"
                                @mouseout="($event.currentTarget as HTMLElement).style.background = 'var(--surface-2)'">
                                <Icon name="lucide:arrow-left" class="h-4 w-4" :stroke-width="2" />
                                {{ t('backToGroup').replace('{group}', groupTitle || '') }}
                            </button>
                        </div>
                        <p class="eyebrow mb-2">Contact sheet</p>
                        <h1 class="display-title text-4xl sm:text-4xl lg:text-5xl mb-2" style="color: var(--text-1);">{{ t('allPictures') }}</h1>
                        <div class="text-sm" style="color: var(--text-2);">
                            <span v-if="groupDescription">{{ groupDescription }}</span>
                        </div>
                    </div>
                    <div v-if="faceSearchEnabled" class="flex items-center gap-3">
                        <button v-if="faceSearchEnabled" @click="toggleFaceSearch" :aria-pressed="showFaceSearch"
                            class="px-5 py-2.5 rounded-full text-sm font-semibold transition inline-flex items-center gap-2"
                            :style="showFaceSearch
                                ? 'background: var(--accent); color: var(--accent-text);'
                                : 'background: var(--surface-2); color: var(--text-1); border: 1px solid var(--separator);'">
                            <Icon name="lucide:scan-face" class="h-4 w-4" :stroke-width="2" />
                            {{ t('searchByFace') }}
                        </button>
                    </div>
                </div>

                <FaceSearch v-if="showFaceSearch && faceSearchEnabled" ref="faceSearchRef" :album-ids="faceSearchAlbumIds"
                    :favorited-map="favoritesMap" scale-to-viewport @toggle-favorite="toggleFavorite($event)"
                    @results-change="faceSearchHasResults = $event" />

                <!-- Loading Photos State -->
                <div v-if="!faceSearchHasResults && loadingPhotos && photos.length === 0" class="flex justify-center py-12">
                    <div class="w-8 h-8 rounded-full border-2 animate-spin"
                        style="border-color: var(--separator); border-top-color: var(--accent);"></div>
                </div>

                <!-- Empty State -->
                <div v-else-if="!faceSearchHasResults && photos.length === 0" class="text-center py-12 rounded-2xl"
                    style="background: var(--surface-1); border: 1px solid var(--separator);">
                    <div class="text-5xl sm:text-6xl mb-4">📷</div>
                    <h3 class="text-lg sm:text-xl font-bold mb-2" style="color: var(--text-1);">{{ t('noPhotosYet') }}</h3>
                </div>

                <!-- Photo Grid -->
                <div v-else-if="!faceSearchHasResults && picturesLayout" ref="containerRef" class="relative w-full"
                    :style="{ height: `${picturesLayout.containerHeight}px` }">
                    <PhotoTile
                        v-for="(photo, index) in photos"
                        :key="photo.id"
                        :photo="photo"
                        :position="picturesLayout.getPosition(index)"
                        :show-favorite="true"
                        :favorited="isFavorited(photo.id)"
                        @click="openPhotoViewer(index)"
                        @toggle-favorite="toggleFavorite(photo.id)"
                    />
                </div>

                <!-- Infinite Scroll Sentinel -->
                <div v-if="!faceSearchHasResults" ref="sentinelRef" class="h-20 flex justify-center items-center mt-4">
                    <div v-if="loadingMore" class="w-6 h-6 rounded-full border-2 animate-spin"
                        style="border-color: var(--separator); border-top-color: var(--accent);"></div>
                </div>
            </div>

            <!-- Album View -->
            <div v-else>
                <div v-if="isPictureGroup" class="mb-6 rounded-2xl px-4 py-3 text-sm flex flex-wrap items-center justify-between gap-3"
                    style="background: var(--surface-1); border: 1px solid var(--separator); color: var(--text-2);">
                    <span v-if="!showingAllPhotos">
                        This subset is a part of <strong style="color: var(--text-1);">{{ albumName }}</strong>
                    </span>
                    <span v-else>
                        Viewing all pictures from <strong style="color: var(--text-1);">{{ albumName }}</strong>
                    </span>
                    <button v-if="!showingAllPhotos" @click="viewAllAlbumPhotos"
                        class="px-4 py-2 rounded-full text-sm font-semibold transition"
                        style="background: var(--accent); color: var(--accent-text);">
                        View All
                    </button>
                    <button v-else @click="viewPictureSubset"
                        class="px-4 py-2 rounded-full text-sm font-semibold transition"
                        style="background: var(--surface-2); color: var(--text-1); border: 1px solid var(--separator);">
                        Back to subset
                    </button>
                </div>
                <!-- Header -->
                <div
                    class="pt-4 sm:pt-0 mb-6 sm:mb-8 flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
                    <div class="text-left md:text-left">
                        <div v-if="shareType === 'group'" class="mb-2">
                            <button @click="unloadFavorites(); viewMode = 'group'"
                                class="flex items-center gap-1 text-sm px-3 py-1 rounded-full transition"
                                style="background: var(--surface-2); color: var(--text-2); border: 1px solid var(--separator);"
                                @mouseover="($event.currentTarget as HTMLElement).style.background = 'var(--surface-3)'"
                                @mouseout="($event.currentTarget as HTMLElement).style.background = 'var(--surface-2)'">
                                <Icon name="lucide:arrow-left" class="h-4 w-4" :stroke-width="2" />
                                {{ t('backToGroup').replace('{group}', groupTitle || '') }}
                            </button>
                        </div>
                        <p class="eyebrow mb-2">Event gallery</p>
                        <h1 class="display-title text-4xl sm:text-5xl lg:text-6xl mb-2" style="color: var(--text-1);">{{ albumName }}</h1>
                        <div class="text-sm" style="color: var(--text-2);">
                            <span v-if="eventDate">{{ formatDate(eventDate) }}</span>
                            <div v-if="isPictureGroup && albumDescription" class="whitespace-pre-line mt-1" style="color: var(--text-3);">
                                {{ albumDescription }}
                            </div>
                            <div v-if="description && (!isPictureGroup || normalizedDescription !== normalizedAlbumDescription)"
                                class="whitespace-pre-line mt-2" style="color: var(--text-3);">
                                <span v-if="isPictureGroup" class="block text-[11px] font-semibold uppercase tracking-wide mb-0.5"
                                    style="color: var(--text-2);">Subset note</span>
                                {{ description }}
                            </div>
                            <div v-if="photographers.length > 0" class="flex items-center gap-2 mt-2">
                                <span style="color: var(--text-3);">{{ t('by') }}</span>
                                <button @click="showPhotographersModal = true"
                                    class="transition underline decoration-dotted" style="color: var(--accent);">
                                    {{ photographersDisplay }}
                                </button>
                            </div>
                        </div>
                    </div>
                    <div v-if="faceSearchEnabled" class="flex items-center gap-3">
                        <button v-if="faceSearchEnabled" @click="toggleFaceSearch" :aria-pressed="showFaceSearch"
                            class="px-5 py-2.5 rounded-full text-sm font-semibold transition inline-flex items-center gap-2"
                            :style="showFaceSearch
                                ? 'background: var(--accent); color: var(--accent-text);'
                                : 'background: var(--surface-2); color: var(--text-1); border: 1px solid var(--separator);'">
                            <Icon name="lucide:scan-face" class="h-4 w-4" :stroke-width="2" />
                            {{ t('searchByFace') }}
                        </button>
                    </div>
                </div>

                <FaceSearch v-if="showFaceSearch && faceSearchEnabled" ref="faceSearchRef" :album-ids="faceSearchAlbumIds"
                    :favorited-map="favoritesMap" scale-to-viewport @toggle-favorite="toggleFavorite($event)"
                    @results-change="faceSearchHasResults = $event" />

                <!-- Loading Photos State -->
                <div v-if="!faceSearchHasResults && loadingPhotos && photos.length === 0" class="flex justify-center py-12">
                    <div class="w-8 h-8 rounded-full border-2 animate-spin"
                        style="border-color: var(--separator); border-top-color: var(--accent);"></div>
                </div>

                <!-- Empty State -->
                <div v-else-if="!faceSearchHasResults && photos.length === 0" class="text-center py-12 rounded-2xl"
                    style="background: var(--surface-1); border: 1px solid var(--separator);">
                    <div class="text-5xl sm:text-6xl mb-4">📷</div>
                    <h3 class="text-lg sm:text-xl font-bold mb-2" style="color: var(--text-1);">{{ t('noPhotosYet') }}</h3>
                </div>

                <!-- Photo Grid -->
                <div v-else-if="!faceSearchHasResults && picturesLayout" ref="containerRef" class="relative w-full"
                    :style="{ height: `${picturesLayout.containerHeight}px` }">
                    <PhotoTile
                        v-for="(photo, index) in photos"
                        :key="photo.id"
                        :photo="photo"
                        :position="picturesLayout.getPosition(index)"
                        :show-favorite="true"
                        :favorited="isFavorited(photo.id)"
                        @click="openPhotoViewer(index)"
                        @toggle-favorite="toggleFavorite(photo.id)"
                    />
                </div>

                <!-- Infinite Scroll Sentinel -->
                <div v-if="!faceSearchHasResults" ref="sentinelRef" class="h-20 flex justify-center items-center mt-4">
                    <div v-if="loadingMore" class="w-6 h-6 rounded-full border-2 animate-spin"
                        style="border-color: var(--separator); border-top-color: var(--accent);"></div>
                </div>
            </div>
        </div>

        <!-- Photographers Modal -->
        <div v-if="showPhotographersModal"
            class="fixed inset-0 flex items-center justify-center p-4 z-50"
            style="background: rgba(0,0,0,0.4); backdrop-filter: blur(8px); -webkit-backdrop-filter: blur(8px);"
            @mousedown="handleBackdropMousedown"
            @mouseup="handleBackdropMouseup($event, () => showPhotographersModal = false)">
            <div class="rounded-2xl p-6 max-w-md w-full"
                style="background: var(--surface-1); border: 1px solid var(--separator); box-shadow: var(--shadow-xl);">
                <div class="flex justify-between items-center mb-4">
                    <h3 class="text-xl font-bold" style="color: var(--text-1);">{{ t('photographers') }}</h3>
                    <button @click="showPhotographersModal = false" class="transition"
                        style="color: var(--text-3);"
                        @mouseover="($event.currentTarget as HTMLElement).style.color = 'var(--text-1)'"
                        @mouseout="($event.currentTarget as HTMLElement).style.color = 'var(--text-3)'">
                        <Icon name="lucide:x" class="h-5 w-5" :stroke-width="2" />
                    </button>
                </div>

                <div class="space-y-2">
                    <div v-for="photographer in photographers" :key="photographer.id"
                        class="p-3 rounded-xl" style="background: var(--surface-2); border: 1px solid var(--separator);">
                        <div class="flex items-center justify-between gap-3">
                            <div class="flex items-center gap-3 flex-1 min-w-0">
                                <img v-if="photographer.avatar" :src="photographer.avatar"
                                    class="w-10 h-10 rounded-full object-cover flex-shrink-0"
                                    style="border: 1px solid var(--separator);" />
                                <div v-else
                                    class="w-10 h-10 rounded-full flex items-center justify-center text-accent-text font-bold text-sm flex-shrink-0"
                                    style="background: var(--accent);">
                                    {{ photographer.name?.charAt(0) || '?' }}
                                </div>
                                <div class="flex-1 min-w-0">
                                    <p class="font-medium text-sm leading-tight truncate" style="color: var(--text-1);">{{ photographer.name }}</p>
                                    <a v-if="photographer.instagram"
                                        :href="`https://instagram.com/${photographer.instagram || ''}`" target="_blank"
                                        rel="noopener noreferrer"
                                        class="inline-flex items-center gap-1.5 mt-0.5 text-xs transition hover:opacity-80"
                                        style="color: var(--text-2);">
                                        <Icon name="lucide:instagram" class="w-3.5 h-3.5 flex-shrink-0" style="color: var(--accent);" />
                                        <span>@{{ photographer.instagram }}</span>
                                    </a>
                                </div>
                            </div>
                            <span class="px-2 py-0.5 rounded-full text-xs font-medium whitespace-nowrap flex-shrink-0"
                                style="background: var(--accent-light); color: var(--accent);">
                                {{ photographer.role }}
                            </span>
                        </div>
                    </div>
                </div>
            </div>
        </div>

        <!-- Favorites download bar -->
        <Transition name="slide-up">
            <div v-if="favorites.size > 0 && !selectedPhoto"
                class="fixed bottom-8 left-1/2 -translate-x-1/2 rounded-full px-5 py-3 flex items-center gap-4 z-40 whitespace-nowrap"
                style="background: var(--surface-1); border: 1px solid var(--separator); box-shadow: var(--shadow-xl);">
                <div class="text-sm font-medium pr-4 flex items-center gap-2" style="color: var(--text-1); border-right: 1px solid var(--separator);">
                    <Icon name="lucide:heart" class="h-4.5 w-4.5 text-error flex-shrink-0" style="fill: currentColor;" />
                    <span>{{ t('selectedCount').replace('{count}', String(favorites.size)).replace('{plural}', favorites.size === 1 ? t('photo') : t('photos')) }}</span>
                </div>

                <button @click="clearFavorites" class="text-sm transition" style="color: var(--text-2);">
                    {{ t('clear') }}
                </button>

                <div class="h-4 w-px" style="background: var(--separator);"></div>

                <button @click="downloadFavorites" :disabled="downloading"
                    class="flex items-center gap-1.5 text-sm font-medium transition" style="color: var(--text-1);">
                    <Icon name="lucide:download" class="h-4 w-4" :stroke-width="2" />
                    <span v-if="downloading">{{ downloadProgress.current }}/{{ downloadProgress.total }}</span>
                    <span v-else>{{ t('download') }}</span>
                </button>
            </div>
        </Transition>

        <!-- Download Progress Modal -->
        <div v-if="downloading"
            class="fixed inset-0 flex items-center justify-center p-4 z-50"
            style="background: rgba(0,0,0,0.4); backdrop-filter: blur(8px);">
            <div class="rounded-2xl p-6 max-w-sm w-full"
                style="background: var(--surface-1); border: 1px solid var(--separator); box-shadow: var(--shadow-xl);">
                <h3 class="text-base font-bold mb-4 text-center" style="color: var(--text-1);">
                    {{ pendingShareFiles ? (isSharing ? t('sharingPhotos') : t('photosReadyTitle')) : t('downloadingPhotos') }}
                </h3>

                <template v-if="pendingShareFiles">
                    <div class="mb-6 text-center">
                        <p class="text-sm" :class="isSharing ? 'mb-2' : ''" style="color: var(--text-2);">
                            {{ t('photosReady') }}
                        </p>
                        <p v-if="isSharing" class="text-xs font-semibold animate-pulse" style="color: var(--accent);">
                            {{ t('doNotClose') }}
                        </p>
                    </div>
                    <div class="flex flex-col gap-2">
                        <button @click="shareFavorites"
                            :disabled="isSharing"
                            class="w-full py-3 rounded-xl text-sm font-semibold transition active:scale-95 text-accent-text flex items-center justify-center gap-2 disabled:opacity-50"
                            style="background: var(--accent);">
                            <span v-if="isSharing" class="w-4 h-4 rounded-full border-2 animate-spin"
                                style="border-color: color-mix(in srgb, var(--accent-text) 30%, transparent); border-top-color: var(--accent-text);"></span>
                            {{ isSharing ? t('saving').replace('...', '') : t('shareSaveNow') }}
                        </button>
                        <button @click="downloadFavoritesAsZip"
                            :disabled="isSharing"
                            class="w-full py-3 rounded-xl text-sm font-semibold transition disabled:opacity-50 flex items-center justify-center gap-2"
                            style="color: var(--text-1); background: var(--surface-2); border: 1px solid var(--separator);"
                            @mouseover="($event.currentTarget as HTMLElement).style.background = 'var(--surface-3)'"
                            @mouseout="($event.currentTarget as HTMLElement).style.background = 'var(--surface-2)'">
                            <Icon name="lucide:download" class="h-4 w-4" :stroke-width="2" />
                            {{ t('downloadZip') }}
                        </button>
                        <button @click="cancelShare"
                            :disabled="isSharing"
                            class="w-full py-3 rounded-xl text-sm font-semibold transition hover:bg-white/5 disabled:opacity-50"
                            style="color: var(--text-2);">
                            {{ t('cancel') }}
                        </button>
                    </div>
                </template>
                <template v-else>
                    <div class="mb-2 flex justify-between text-sm">
                        <span style="color: var(--text-2);">{{ t('progress') }}</span>
                        <span style="color: var(--accent); font-weight: 600;">{{ Math.round((downloadProgress.current / downloadProgress.total) * 100) }}%</span>
                    </div>

                    <div class="w-full rounded-full h-2 mb-4 overflow-hidden" style="background: var(--surface-3);">
                        <div class="h-full rounded-full transition-all duration-300 ease-out"
                            style="background: var(--accent);"
                            :style="{ width: `${(downloadProgress.current / downloadProgress.total) * 100}%` }">
                        </div>
                    </div>

                    <p class="text-center text-xs" style="color: var(--text-3);">
                        {{ downloadProgress.current }} / {{ downloadProgress.total }} {{ t('filesProcessed') }}
                    </p>
                </template>
            </div>
        </div>

        <!-- Photo Viewer -->
        <PhotoViewer v-if="selectedPhoto" :photo="selectedPhoto" :has-previous="selectedPhotoIndex! > 0"
            :has-next="selectedPhotoIndex! < (photos.length || 0) - 1" :previous-photo-id="previousPhotoId"
            :next-photo-id="nextPhotoId" :previous-photo-timestamp="previousPhotoTimestamp"
            :next-photo-timestamp="nextPhotoTimestamp" :show-metadata="showMetadata"
            :show-favorite="true"
            :show-people="true" :album-id="albumId"
            :is-favorited="selectedPhoto ? isFavorited(selectedPhoto.id) : false"
            @close="closePhotoViewer" @previous="previousPhoto" @next="nextPhoto"
            @toggle-favorite="selectedPhoto && toggleFavorite(selectedPhoto.id)" />
        <!-- Download Success Support Modal -->
        <div v-if="showDownloadSuccessModal"
            class="fixed inset-0 flex items-center justify-center p-4 z-[60]"
            style="background: rgba(0,0,0,0.4); backdrop-filter: blur(8px);"
            @click.self="showDownloadSuccessModal = false">
            <div class="rounded-2xl p-6 max-w-md w-full text-center"
                style="background: var(--surface-1); border: 1px solid var(--separator); box-shadow: var(--shadow-xl);">
                
                <div class="w-12 h-12 rounded-full flex items-center justify-center mx-auto mb-4"
                    style="background: rgba(var(--accent-rgb), 0.1); color: var(--accent);">
                    <Icon name="lucide:arrow-down-to-line" class="h-6 w-6" :stroke-width="2.5" />
                </div>

                <h3 class="text-xl font-bold mb-1" style="color: var(--text-1);">{{ isIOS ? t('downloadComplete') : t('downloadStarted') }}</h3>
                <p class="text-sm mb-6" style="color: var(--text-3);">{{ t('supportPhotographers') }}</p>

                <div class="space-y-3 text-left max-h-60 overflow-y-auto pr-1 mb-6">
                    <div v-for="photographer in downloadedPhotographers" :key="photographer.id"
                        class="p-3 rounded-xl flex items-center justify-between gap-3"
                        style="background: var(--surface-2); border: 1px solid var(--separator);">
                        <div class="flex items-center gap-3 flex-1 min-w-0">
                            <img v-if="photographer.avatar" :src="photographer.avatar"
                                class="w-10 h-10 rounded-full object-cover flex-shrink-0"
                                style="border: 1px solid var(--separator);" />
                            <div v-else
                                class="w-10 h-10 rounded-full flex items-center justify-center text-accent-text font-bold text-sm flex-shrink-0"
                                style="background: var(--accent);">
                                {{ photographer.name?.charAt(0) || '?' }}
                            </div>
                            <div class="flex-1 min-w-0">
                                <p class="font-medium text-sm break-words" style="color: var(--text-1);">{{ photographer.name }}</p>
                                <p v-if="photographer.instagram" class="text-xs mt-0.5 break-words" style="color: var(--text-3);">@{{ photographer.instagram }}</p>
                            </div>
                        </div>
                        <a v-if="photographer.instagram"
                            :href="`https://instagram.com/${photographer.instagram}`"
                            target="_blank"
                            rel="noopener noreferrer"
                            class="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition flex-shrink-0"
                            style="background: var(--accent); color: var(--accent-text);"
                            @mouseover="($event.currentTarget as HTMLElement).style.opacity = '0.9'"
                            @mouseout="($event.currentTarget as HTMLElement).style.opacity = '1'">
                            <Icon name="lucide:instagram" class="w-3.5 h-3.5" />
                            Follow
                        </a>
                    </div>
                </div>

                <button @click="showDownloadSuccessModal = false"
                    class="w-full py-2.5 rounded-xl font-medium transition"
                    style="background: var(--surface-2); border: 1px solid var(--separator); color: var(--text-1);"
                    @mouseover="($event.currentTarget as HTMLElement).style.background = 'var(--surface-3)'"
                    @mouseout="($event.currentTarget as HTMLElement).style.background = 'var(--surface-2)'">
                    {{ t('done') }}
                </button>
            </div>
        </div>

    </div>
</template>

<script setup lang="ts">
const dialog = useDialog()
import JSZip from 'jszip'
import { setAuthToken, buildAssetUrl } from '~/utils/auth-client'

const MAX_ZIP_SIZE = 100 * 1024 * 1024 // 100 MB
const MAX_SHARE_SIZE = 25 * 1024 * 1024 // 25 MB
const MAX_SHARE_COUNT = 15

const downloadBlob = (blob: Blob, filename: string) => {
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = filename
    document.body.appendChild(a)
    a.click()
    document.body.removeChild(a)
    setTimeout(() => URL.revokeObjectURL(url), 1000)
}

interface Photo {
    id: string

    filename: string
    originalName: string
    size: number
    width: number | null
    height: number | null
    blurhash: string | null
    dateTaken: number | null
    createdAt: number
    updatedAt?: number
    uploader: {
        id: string
        name: string | null
    } | null
    // EXIF data
    cameraModel?: string | null
    lens?: string | null
    focalLength?: string | null
    aperture?: string | null
    shutterSpeed?: string | null
    iso?: number | null
}

const route = useRoute()
const token = route.params.token as string

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
const isUUID = UUID_REGEX.test(token)
const isPublicAlbum = ref(false)
const isPictureGroup = ref(false)
const showingAllPhotos = ref(false)

// Auth State
const loading = ref(true)
const error = ref('')
const requiresPassword = ref(false)
const password = ref('')
const saving = ref(false)
const isAuthenticated = ref(false)
const showMetadata = ref(true)
const faceSearchEnabled = ref(false)
const showFaceSearch = ref(false)
const faceSearchRef = ref<{ startOver: () => void } | null>(null)
// Becomes true once a search actually finds faces, so the parent can hide the
// album grid only when there are results to show.
const faceSearchHasResults = ref(false)

const toggleFaceSearch = () => {
    if (showFaceSearch.value) {
        // Already open: re-click runs a fresh search (re-opens the picker).
        faceSearchRef.value?.startOver()
    } else {
        showFaceSearch.value = true
    }
}

// View Mode
const viewMode = ref<'album' | 'group' | 'all-group-photos'>('album')
const shareType = ref<'album' | 'group' | 'view' | 'upload'>('view')

// Group Data
const groupTitle = ref('')
const groupDescription = ref('')
const groupAlbums = ref<any[]>([])

// Album Metadata
const albumId = ref('')
const albumName = ref('')
const ownerName = ref('')
const description = ref('')
const albumDescription = ref('')
const eventDate = ref<number | null>(null)
const normalizedDescription = computed(() => description.value.trim())
const normalizedAlbumDescription = computed(() => albumDescription.value.trim())

// Face search scope: the current album, or every album in a share group.
const faceSearchAlbumIds = computed(() => {
    if (viewMode.value === 'album' && albumId.value) return [albumId.value]
    return groupAlbums.value.map((album: any) => album.id).filter(Boolean)
})

const pageTitle = computed(() => {
    if (viewMode.value === 'all-group-photos') return `All Pictures from ${groupTitle.value}`
    return viewMode.value === 'group' ? groupTitle.value : albumName.value
})

// Photos State
const photos = ref<Photo[]>([])
const loadingPhotos = ref(false)
const loadingMore = ref(false)
const page = ref(1)
const limit = ref(50)
const hasMore = ref(false)
const sentinelRef = ref<HTMLElement | null>(null)

// Layout State
const { containerRef, picturesLayout } = useJustifiedLayout(photos, { scaleToViewport: true })

// Download State
const downloading = ref(false)
const downloadProgress = ref({ current: 0, total: 0 })
const pendingShareFiles = ref<File[] | null>(null)
const isSharing = ref(false)
const showDownloadSuccessModal = ref(false)
const downloadedPhotographers = ref<any[]>([])
const photosToSupportAfterShare = ref<any[]>([])

import { t, initLanguage } from '~/utils/i18n'

onMounted(() => {
    initLanguage()
})

const showSupportPopup = (downloadedPhotos: any[]) => {
    const map = new Map()
    downloadedPhotos.forEach(photo => {
        const u = photo.uploader || (photo.uploaderId ? {
            id: photo.uploaderId,
            name: photo.uploaderName,
            instagram: photo.uploaderInstagram,
            avatar: photo.uploaderAvatarPath ? `/api/assets/avatar/${photo.uploaderId}` : null
        } : null)

        if (u) {
            map.set(u.id, {
                id: u.id,
                name: u.name || 'Unknown',
                instagram: u.instagram || null,
                avatar: u.avatar || null
            })
        } else if (linkData.value?.data?.owner) {
            const owner = linkData.value.data.owner
            map.set(owner.id, {
                id: owner.id,
                name: owner.name || 'Unknown',
                instagram: owner.instagram || null,
                avatar: owner.avatar ? `/api/assets/avatar/${owner.id}` : null
            })
        }
    })
    downloadedPhotographers.value = Array.from(map.values())
    showDownloadSuccessModal.value = true
}

const shareFavorites = async () => {
    if (!pendingShareFiles.value || !navigator.share) return
    isSharing.value = true
    let sharedSuccessfully = false
    try {
        await navigator.share({ files: pendingShareFiles.value })
        sharedSuccessfully = true
    } catch (err: any) {
        if (err.name !== 'AbortError') {
            console.error('Share favorites error:', err)
            dialog.toast('Failed to share photos')
        }
    } finally {
        isSharing.value = false
        downloading.value = false
        pendingShareFiles.value = null
        downloadProgress.value = { current: 0, total: 0 }
        if (sharedSuccessfully) {
            showSupportPopup(photosToSupportAfterShare.value)
        }
    }
}

const cancelShare = () => {
    if (isSharing.value) return
    downloading.value = false
    pendingShareFiles.value = null
    downloadProgress.value = { current: 0, total: 0 }
}

const downloadFavoritesAsZip = async () => {
    if (!pendingShareFiles.value) return
    isSharing.value = true
    let downloadSuccess = false
    try {
        const folderName = (viewMode.value === 'album' ? albumName.value : groupTitle.value) || 'photos'
        
        const files = pendingShareFiles.value
        const batches: File[][] = []
        let currentBatch: File[] = []
        let currentBatchSize = 0

        for (const file of files) {
            if (currentBatchSize + file.size > MAX_ZIP_SIZE && currentBatch.length > 0) {
                batches.push(currentBatch)
                currentBatch = []
                currentBatchSize = 0
            }
            currentBatch.push(file)
            currentBatchSize += file.size
        }
        if (currentBatch.length > 0) {
            batches.push(currentBatch)
        }

        for (let i = 0; i < batches.length; i++) {
            const batch = batches[i]!
            const zip = new JSZip()
            const folder = zip.folder(folderName)
            batch.forEach(f => {
                folder?.file(f.name, f)
            })
            const content = await zip.generateAsync({ type: 'blob' })
            const partSuffix = batches.length > 1 ? `-part${i + 1}` : ''
            downloadBlob(content, `${folderName}-selected${partSuffix}.zip`)

            if (i < batches.length - 1) {
                await new Promise(r => setTimeout(r, 600))
            }
        }
        
        downloadSuccess = true
    } catch (err) {
        console.error('Download ZIP error:', err)
        dialog.toast('Failed to download ZIP')
    } finally {
        isSharing.value = false
        downloading.value = false
        pendingShareFiles.value = null
        downloadProgress.value = { current: 0, total: 0 }
        if (downloadSuccess) {
            showSupportPopup(photosToSupportAfterShare.value)
        }
    }
}

// Favorites State — reactive object so toggling one photo only re-renders that tile
const favoritesMap = reactive<Record<string, boolean>>({})
const favorites = computed(() => new Set(Object.keys(favoritesMap).filter(k => favoritesMap[k])))

const favoritesKey = (contextId: string) => `pichaus_favorites_${token}_${contextId}`

const currentFavoritesKey = computed(() => {
    if (viewMode.value === 'album' && albumId.value) return favoritesKey(albumId.value)
    if (viewMode.value === 'all-group-photos') return favoritesKey('all')
    return null
})

const isFavorited = (photoId: string) => !!favoritesMap[photoId]

const toggleFavorite = (photoId: string) => {
    if (favoritesMap[photoId]) {
        delete favoritesMap[photoId]
    } else {
        favoritesMap[photoId] = true
    }
    const key = currentFavoritesKey.value
    if (!key) return
    nextTick(() => {
        const ids = Object.keys(favoritesMap).filter(k => favoritesMap[k])
        if (ids.length > 0) {
            localStorage.setItem(key, JSON.stringify(ids))
        } else {
            localStorage.removeItem(key)
        }
    })
}

// Clears the reactive map only — keeps localStorage so selections restore on return
const unloadFavorites = () => {
    Object.keys(favoritesMap).forEach(k => delete favoritesMap[k])
}

// Full clear — wipes map + localStorage (for the explicit "Clear" button)
const clearFavorites = () => {
    const key = currentFavoritesKey.value
    unloadFavorites()
    if (key) localStorage.removeItem(key)
}

const loadFavoritesForContext = (contextId: string) => {
    unloadFavorites()
    const saved = localStorage.getItem(favoritesKey(contextId))
    if (saved) {
        try {
            const ids: string[] = JSON.parse(saved)
            ids.forEach(id => { favoritesMap[id] = true })
        } catch {}
    }
}

// Platform detection
const isIOS = computed(() => {
    if (typeof window === 'undefined') return false
    return /iPad|iPhone|iPod/.test(navigator.userAgent) ||
        (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)
})

// Photographers modal state
const showPhotographersModal = ref(false)
const photographers = ref<Array<{
    id: string
    name: string
    email: string | null
    instagram: string | null
    role: string
    avatar?: string | null
}>>([])

// Backdrop drag-close prevention helpers
let backdropMouseDownTarget = false
const handleBackdropMousedown = (e: MouseEvent) => {
    backdropMouseDownTarget = e.target === e.currentTarget
}
const handleBackdropMouseup = (e: MouseEvent, closeFn: () => void) => {
    if (backdropMouseDownTarget && e.target === e.currentTarget) {
        closeFn()
    }
    backdropMouseDownTarget = false
}

// Helper: Extract nickname in parenthesis if exists, otherwise fall back to first name
const formatUploaderDisplayName = (fullName: string | null) => {
    if (!fullName) return 'Unknown'
    const nickMatch = fullName.match(/\(([^)]+)\)/)
    if (nickMatch && nickMatch[1]) {
        return nickMatch[1].trim()
    }
    return fullName.split(' ')[0]
}

// Computed: Display text for photographers (first names or nicknames only)
const photographersDisplay = computed(() => {
    return photographers.value
        .map(p => formatUploaderDisplayName(p.name))
        .join(', ')
})

// Download all photos
const downloadAll = async () => {
    if (downloading.value) return
    downloading.value = true
    downloadProgress.value = { current: 0, total: 0 }
    pendingShareFiles.value = null
    isSharing.value = false
    let skipCleanup = false
    const folderName = (viewMode.value === 'album' ? albumName.value : groupTitle.value) || 'photos'

    try {
        // Fetch only the current scope. Picture-group links must not silently
        // turn a "download all" action into a full-album download.
        const photosToDownload = isPictureGroup.value && !showingAllPhotos.value
            ? (await $fetch<{ success: boolean; data: { photos: any[] } }>(`/api/v1/share-links/${token}/photos`, {
                params: { page: 1, limit: 1000 },
            })).data.photos
            : (await $fetch<{ success: boolean; data: any[] }>(`/api/v1/album/${albumId.value}/download-info`)).data

        if (photosToDownload.length === 0) {
            dialog.toast('No photos to download', 'warning')
            downloading.value = false
            return
        }

        downloadProgress.value.total = photosToDownload.length

        const files: { blob: Blob; name: string }[] = []
        
        // Download each photo
        const promises = photosToDownload.map(async (photo) => {
            try {
                const res = await fetch(buildAssetUrl(`/api/assets/full/${photo.id}?t=${photo.updatedAt || photo.createdAt || ''}`))
                const blob = await res.blob()
                files.push({ blob, name: photo.originalName })
                downloadProgress.value.current++
            } catch (err) {
                console.error(`Failed to download ${photo.originalName}`, err)
            }
        })

        await Promise.all(promises)

        if (files.length === 0) {
            downloading.value = false
            return
        }

        const totalSize = files.reduce((sum, f) => sum + f.blob.size, 0)
        let canShareNatively = false

        if (isIOS.value && navigator.canShare && files.length <= MAX_SHARE_COUNT && totalSize <= MAX_SHARE_SIZE) {
            const shareFiles = files.map(f => new File([f.blob], f.name, { type: f.blob.type }))
            if (navigator.canShare({ files: shareFiles })) {
                canShareNatively = true
                pendingShareFiles.value = shareFiles
                photosToSupportAfterShare.value = photosToDownload
                skipCleanup = true
                return
            }
        }

        // All other platforms / fallback: zip download
        const batches: { blob: Blob; name: string }[][] = []
        let currentBatch: { blob: Blob; name: string }[] = []
        let currentBatchSize = 0

        for (const file of files) {
            if (currentBatchSize + file.blob.size > MAX_ZIP_SIZE && currentBatch.length > 0) {
                batches.push(currentBatch)
                currentBatch = []
                currentBatchSize = 0
            }
            currentBatch.push(file)
            currentBatchSize += file.blob.size
        }
        if (currentBatch.length > 0) {
            batches.push(currentBatch)
        }

        for (let i = 0; i < batches.length; i++) {
            const batch = batches[i]!
            const zip = new JSZip()
            const folder = zip.folder(folderName)
            batch.forEach(f => folder?.file(f.name, f.blob))
            const content = await zip.generateAsync({ type: 'blob' })
            const partSuffix = batches.length > 1 ? `-part${i + 1}` : ''
            downloadBlob(content, `${folderName}${partSuffix}.zip`)

            if (i < batches.length - 1) {
                await new Promise(r => setTimeout(r, 600))
            }
        }

        showSupportPopup(photosToDownload)
    } catch (err) {
        console.error('Download all error:', err)
        dialog.toast('Failed to download photos')
    } finally {
        if (!skipCleanup) {
            downloading.value = false
            downloadProgress.value = { current: 0, total: 0 }
        }
    }
}

// Download all photos from all group albums
const downloadAllGroupPhotos = async () => {
    if (downloading.value) return
    downloading.value = true
    downloadProgress.value = { current: 0, total: 0 }
    pendingShareFiles.value = null
    isSharing.value = false
    let skipCleanup = false

    try {
        // Collect all photos to download
        const photosToDownload: any[] = []

        for (const album of groupAlbums.value) {
            try {
                const response = await $fetch<{ success: boolean; data: any[] }>(`/api/v1/album/${album.id}/download-info`)
                if (response.data && Array.isArray(response.data)) {
                    photosToDownload.push(...response.data.map((p: any) => ({ ...p, albumName: album.name })))
                }
            } catch (err) {
                console.error(`Failed to get download info for album ${album.id}:`, err)
            }
        }

        if (photosToDownload.length === 0) {
            dialog.toast('No photos to download', 'warning')
            downloading.value = false
            return
        }

        downloadProgress.value.total = photosToDownload.length

        const files: { blob: Blob; name: string; albumName?: string }[] = []

        // Download each photo
        const promises = photosToDownload.map(async (photo) => {
            try {
                const res = await fetch(buildAssetUrl(`/api/assets/full/${photo.id}?t=${photo.updatedAt || photo.createdAt || ''}`))
                const blob = await res.blob()
                files.push({ blob, name: photo.originalName, albumName: photo.albumName })
                downloadProgress.value.current++
            } catch (err) {
                console.error(`Failed to download ${photo.originalName}`, err)
            }
        })

        await Promise.all(promises)

        if (files.length === 0) {
            downloading.value = false
            return
        }

        const totalSize = files.reduce((sum, f) => sum + f.blob.size, 0)
        const folderName = groupTitle.value || 'group'

        if (isIOS.value && navigator.canShare && files.length <= MAX_SHARE_COUNT && totalSize <= MAX_SHARE_SIZE) {
            const shareFiles = files.map(f => new File([f.blob], f.name, { type: f.blob.type }))
            if (navigator.canShare({ files: shareFiles })) {
                pendingShareFiles.value = shareFiles
                photosToSupportAfterShare.value = photosToDownload
                skipCleanup = true
                return
            }
        }

        const batches: { blob: Blob; name: string; albumName?: string }[][] = []
        let currentBatch: { blob: Blob; name: string; albumName?: string }[] = []
        let currentBatchSize = 0

        for (const file of files) {
            if (currentBatchSize + file.blob.size > MAX_ZIP_SIZE && currentBatch.length > 0) {
                batches.push(currentBatch)
                currentBatch = []
                currentBatchSize = 0
            }
            currentBatch.push(file)
            currentBatchSize += file.blob.size
        }
        if (currentBatch.length > 0) batches.push(currentBatch)

        for (let i = 0; i < batches.length; i++) {
            const zip = new JSZip()
            const groupFolder = zip.folder(folderName)
            batches[i]!.forEach(f => {
                const albumFolder = groupFolder?.folder(f.albumName || 'uncategorized')
                albumFolder?.file(f.name, f.blob)
            })
            const content = await zip.generateAsync({ type: 'blob' })
            const partSuffix = batches.length > 1 ? `-part${i + 1}` : ''
            downloadBlob(content, `${folderName}-photos${partSuffix}.zip`)
            if (i < batches.length - 1) await new Promise(r => setTimeout(r, 600))
        }

        showSupportPopup(photosToDownload)
    } catch (err) {
        console.error('Download all group photos error:', err)
        dialog.toast('Failed to download photos')
    } finally {
        if (!skipCleanup) {
            downloading.value = false
            downloadProgress.value = { current: 0, total: 0 }
        }
    }
}

// Download selected/favorited photos
const downloadFavorites = async () => {
    if (downloading.value || favorites.value.size === 0) return

    const favIds = [...favorites.value]
    let photosToDownload = photos.value.filter(p => favIds.includes(p.id))

    const folderName = (viewMode.value === 'album' ? albumName.value : groupTitle.value) || 'photos'

    downloading.value = true
    downloadProgress.value = { current: 0, total: favIds.length }
    pendingShareFiles.value = null
    isSharing.value = false

    // Check if we need to fetch missing photos (e.g. after a page reload/lazy loading)
    const allFavsLoaded = favIds.every(id => photos.value.some(p => p.id === id))
    if (!allFavsLoaded) {
        try {
            let allAlbumPhotos: any[] = []
            if (viewMode.value === 'album' && albumId.value) {
                if (isPictureGroup.value && !showingAllPhotos.value) {
                    const response = await $fetch<{ success: boolean; data: { photos: any[] } }>(`/api/v1/share-links/${token}/photos`, {
                        params: { page: 1, limit: 1000 },
                    })
                    allAlbumPhotos = response.data.photos
                } else {
                    const response = await $fetch<{ success: boolean; data: any[] }>(`/api/v1/album/${albumId.value}/download-info`)
                    if (response.success && Array.isArray(response.data)) allAlbumPhotos = response.data
                }
            } else if ((viewMode.value === 'all-group-photos' || viewMode.value === 'group') && groupAlbums.value.length > 0) {
                for (const album of groupAlbums.value) {
                    try {
                        const response = await $fetch<{ success: boolean; data: any[] }>(`/api/v1/album/${album.id}/download-info`)
                        if (response.success && Array.isArray(response.data)) {
                            allAlbumPhotos.push(...response.data)
                        }
                    } catch (err) {
                        console.error(`Failed to get download info for album ${album.id}:`, err)
                    }
                }
            }
            if (allAlbumPhotos.length > 0) {
                // Deduplicate photos by ID to be safe
                const seenIds = new Set<string>()
                const uniquePhotos: any[] = []
                for (const photo of allAlbumPhotos) {
                    if (!seenIds.has(photo.id)) {
                        seenIds.add(photo.id)
                        uniquePhotos.push(photo)
                    }
                }
                photosToDownload = uniquePhotos.filter(p => favIds.includes(p.id))
            }
        } catch (err) {
            console.error('Failed to fetch full photo list for download:', err)
        }
    }

    if (photosToDownload.length === 0) {
        downloading.value = false
        downloadProgress.value = { current: 0, total: 0 }
        return
    }

    downloadProgress.value.total = photosToDownload.length

    let skipCleanup = false
    try {
        const files: { blob: Blob; name: string }[] = []
        for (const photo of photosToDownload) {
            try {
                const res = await fetch(buildAssetUrl(`/api/assets/full/${photo.id}?t=${photo.updatedAt || photo.createdAt || ''}`))
                const blob = await res.blob()
                files.push({ blob, name: photo.originalName })
                downloadProgress.value.current++
            } catch (err) {
                console.error(`Failed to fetch ${photo.originalName}`, err)
            }
        }

        const totalSize = files.reduce((sum, f) => sum + f.blob.size, 0)
        let canShareNatively = false

        if (isIOS.value && navigator.canShare && files.length <= MAX_SHARE_COUNT && totalSize <= MAX_SHARE_SIZE) {
            const shareFiles = files.map(f => new File([f.blob], f.name, { type: f.blob.type }))
            if (navigator.canShare({ files: shareFiles })) {
                canShareNatively = true
                pendingShareFiles.value = shareFiles
                photosToSupportAfterShare.value = photosToDownload
                skipCleanup = true
                return
            }
        }

        // All other platforms / fallback: zip download
        const batches: { blob: Blob; name: string }[][] = []
        let currentBatch: { blob: Blob; name: string }[] = []
        let currentBatchSize = 0

        for (const file of files) {
            if (currentBatchSize + file.blob.size > MAX_ZIP_SIZE && currentBatch.length > 0) {
                batches.push(currentBatch)
                currentBatch = []
                currentBatchSize = 0
            }
            currentBatch.push(file)
            currentBatchSize += file.blob.size
        }
        if (currentBatch.length > 0) {
            batches.push(currentBatch)
        }

        for (let i = 0; i < batches.length; i++) {
            const batch = batches[i]!
            const zip = new JSZip()
            const folder = zip.folder(folderName)
            batch.forEach(f => folder?.file(f.name, f.blob))
            const content = await zip.generateAsync({ type: 'blob' })
            const partSuffix = batches.length > 1 ? `-part${i + 1}` : ''
            downloadBlob(content, `${folderName}-selected${partSuffix}.zip`)

            if (i < batches.length - 1) {
                await new Promise(r => setTimeout(r, 600))
            }
        }

        showSupportPopup(photosToDownload)
    } catch (err: any) {
        if (err.name !== 'AbortError') {
            console.error('Download favorites error:', err)
            dialog.toast('Failed to download photos')
        }
    } finally {
        if (!skipCleanup) {
            downloading.value = false
            downloadProgress.value = { current: 0, total: 0 }
        }
    }
}

// Viewer State
const selectedPhotoIndex = ref<number | null>(null)
const selectedPhoto = computed(() => {
    if (selectedPhotoIndex.value === null || !photos.value.length) return null
    return photos.value[selectedPhotoIndex.value]
})

// Computed: Adjacent photo IDs for preloading
const previousPhotoId = computed(() => {
    if (selectedPhotoIndex.value === null || selectedPhotoIndex.value <= 0) return null
    return photos.value[selectedPhotoIndex.value - 1]?.id || null
})

const nextPhotoId = computed(() => {
    if (selectedPhotoIndex.value === null || !photos.value.length) return null
    if (selectedPhotoIndex.value >= photos.value.length - 1) return null
    return photos.value[selectedPhotoIndex.value + 1]?.id || null
})

const previousPhotoTimestamp = computed(() => {
    if (selectedPhotoIndex.value === null || selectedPhotoIndex.value <= 0) return null
    const photo = photos.value[selectedPhotoIndex.value - 1]
    return photo ? photo.updatedAt || photo.createdAt || null : null
})

const nextPhotoTimestamp = computed(() => {
    if (selectedPhotoIndex.value === null || !photos.value.length) return null
    if (selectedPhotoIndex.value >= photos.value.length - 1) return null
    const photo = photos.value[selectedPhotoIndex.value + 1]
    return photo ? photo.updatedAt || photo.createdAt || null : null
})

// Initial Data Fetch (SSR)
const { data: linkData, error: linkError } = await useFetch<{ success: boolean; data: any }>(
    isUUID ? `/api/pub/album/${token}` : `/api/v1/upload/${token}`
)

// Populate state from SSR data
if (linkData.value?.data) {
    const data = linkData.value.data
    if (data.isPublicAlbum) isPublicAlbum.value = true
    requiresPassword.value = !!data.requiresPassword
    ownerName.value = data.ownerName || ''
    faceSearchEnabled.value = data.faceSearchEnabled !== undefined ? data.faceSearchEnabled : false

    if (data.type === 'group') {
        viewMode.value = 'group'
        shareType.value = 'group'
        groupTitle.value = data.title || ''
        groupDescription.value = data.description || ''
        groupAlbums.value = Array.isArray(data.albums) ? data.albums : []
        showMetadata.value = data.showMetadata !== undefined ? data.showMetadata : false
    } else {
        viewMode.value = 'album'
        shareType.value = data.shareType || 'view' // 'view' or 'upload'
        isPictureGroup.value = data.type === 'picture-group' || !!data.isPictureGroup
        albumId.value = data.albumId || ''
        albumName.value = data.albumName || ''
        description.value = data.description || ''
        albumDescription.value = data.albumDescription || ''
        eventDate.value = data.eventDate || null
        showMetadata.value = data.showMetadata !== undefined ? data.showMetadata : false
    }

    loading.value = false
} else if (linkError.value) {
    error.value = linkError.value.data?.statusMessage || 'Invalid or expired link'
    loading.value = false
}

// Set page title and SEO meta
const url = useRequestURL()
const origin = url.origin

useSeoMeta({
    title: computed(() => pageTitle.value ? `${pageTitle.value} | PicHaus` : 'PicHaus'),
    ogTitle: computed(() => pageTitle.value),
    description: computed(() => (viewMode.value === 'group' ? groupDescription.value : description.value) || `View ${pageTitle.value || 'photos'} on PicHaus`),
    ogDescription: computed(() => (viewMode.value === 'group' ? groupDescription.value : description.value) || `View ${pageTitle.value || 'photos'} on PicHaus`),
    ogImage: computed(() => {
        if (isPictureGroup.value) {
            return `${origin}/api/v1/share-links/${token}/og-image`
        }
        if (viewMode.value === 'group' && groupAlbums.value.length > 0) {
            return `${origin}/api/v1/album/${groupAlbums.value[0].id}/og-image`
        }
        return albumId.value ? `${origin}/api/v1/album/${albumId.value}/og-image` : null
    }),
    twitterCard: 'summary_large_image',
    twitterImage: computed(() => {
        if (isPictureGroup.value) {
            return `${origin}/api/v1/share-links/${token}/og-image`
        }
        if (viewMode.value === 'group' && groupAlbums.value.length > 0) {
            return `${origin}/api/v1/album/${groupAlbums.value[0].id}/og-image`
        }
        return albumId.value ? `${origin}/api/v1/album/${albumId.value}/og-image` : null
    }),
})

const { applyTheme, resetTheme } = useAlbumTheme()
const { settings: siteSettings, applyAccent } = useSiteSettings()

// Auto-access if no password (Client-side only)
onMounted(async () => {
    // Restore favorites for current context
    if (currentFavoritesKey.value) {
        const saved = localStorage.getItem(currentFavoritesKey.value)
        if (saved) {
            try {
                const ids: string[] = JSON.parse(saved)
                ids.forEach(id => { favoritesMap[id] = true })
            } catch {}
        }
    }

    if (linkData.value?.data) {
        applyTheme(linkData.value.data.themePreset, linkData.value.data.customTheme)
    }
    if (isPublicAlbum.value && !isAuthenticated.value) {
        isAuthenticated.value = true
        await fetchPhotos()
    } else if (linkData.value?.data && !linkData.value.data.requiresPassword && !isAuthenticated.value) {
        await handleAccess()
    }
})

const handleAccess = async () => {
    saving.value = true
    try {
        const response = await $fetch<{ success: boolean; data: any }>('/api/v1/auth/guest-login', {
            method: 'POST',
            body: {
                token,
                password: password.value,
            }
        })

        if (response.data?.accessToken) {
            setAuthToken(response.data.accessToken)
        }

        const data = response.data
        faceSearchEnabled.value = data.faceSearchEnabled !== undefined ? data.faceSearchEnabled : faceSearchEnabled.value
        if (data.type === 'group') {
            groupTitle.value = data.title || groupTitle.value
            groupDescription.value = data.description || groupDescription.value
            ownerName.value = data.ownerName || ownerName.value
            groupAlbums.value = Array.isArray(data.albums) ? data.albums : groupAlbums.value
            showMetadata.value = data.showMetadata !== undefined ? data.showMetadata : showMetadata.value
            if (data.themePreset) applyTheme(data.themePreset, data.customTheme)
            isAuthenticated.value = true
        } else {
            albumId.value = data.albumId
            albumName.value = data.albumName || albumName.value
            ownerName.value = data.ownerName || ownerName.value
            description.value = data.description || description.value
            albumDescription.value = data.albumDescription || albumDescription.value
            isPictureGroup.value = data.type === 'picture-group' || !!data.isPictureGroup
            isAuthenticated.value = true
            await fetchPhotos()
        }
    } catch (err: any) {
        dialog.toast(err.data?.statusMessage || 'Failed to access')
        loading.value = false
    } finally {
        saving.value = false
    }
}

// Open Album from Group
const openAlbum = async (album: any) => {
    albumId.value = album.id
    albumName.value = album.name
    description.value = album.description
    eventDate.value = album.eventDate
    showFaceSearch.value = false

    // Reset photos, restore selection for this album
    photos.value = []
    page.value = 1
    hasMore.value = false
    loadFavoritesForContext(album.id)

    viewMode.value = 'album'

    await fetchPhotos()
}

// View all photos from all albums in group
const viewAllGroupPhotos = async () => {
    // Reset photos, restore selection for all-group view
    photos.value = []
    page.value = 1
    hasMore.value = false
    loadFavoritesForContext('all')
    showFaceSearch.value = false

    viewMode.value = 'all-group-photos'

    await fetchAllGroupPhotos()
}

// Fetch all photos from all albums in group
const fetchAllGroupPhotos = async () => {
    try {
        loadingPhotos.value = page.value === 1
        loadingMore.value = page.value > 1

        // Fetch photos from all albums in the group
        const allPhotos: Photo[] = []
        const photosMap = new Map<string, Photo>() // To avoid duplicates

        for (const album of groupAlbums.value) {
            try {
                const response = await $fetch<{ success: boolean; data: any }>(`/api/v1/album/${album.id}?page=1&limit=1000&sort=dateTaken&order=asc`)
                if (response.data.photos) {
                    response.data.photos.forEach((photo: Photo) => {
                        if (!photosMap.has(photo.id)) {
                            photosMap.set(photo.id, photo)
                            allPhotos.push(photo)
                        }
                    })
                }
            } catch (err) {
                console.error(`Failed to load photos from album ${album.id}:`, err)
            }
        }

        // Sort all photos by shot time (dateTaken) ascending group-wide
        allPhotos.sort((a, b) => {
            const timeA = a.dateTaken != null ? a.dateTaken : a.createdAt
            const timeB = b.dateTaken != null ? b.dateTaken : b.createdAt
            return timeA - timeB
        })

        photos.value = allPhotos
        hasMore.value = false // Since we fetch all at once
    } catch (err) {
        console.error('Failed to load all group photos:', err)
    } finally {
        loadingPhotos.value = false
    }
}

const reloadAlbumPhotos = async () => {
    photos.value = []
    page.value = 1
    hasMore.value = false
    selectedPhotoIndex.value = null
    await fetchPhotos()
}

const viewAllAlbumPhotos = async () => {
    showingAllPhotos.value = true
    await reloadAlbumPhotos()
}

const viewPictureSubset = async () => {
    showingAllPhotos.value = false
    await reloadAlbumPhotos()
}

// Fetch photos after access
const fetchPhotos = async () => {
    try {
        loadingPhotos.value = page.value === 1
        loadingMore.value = page.value > 1

        const photoApiUrl = isPictureGroup.value && !showingAllPhotos.value
            ? `/api/v1/share-links/${token}/photos?page=${page.value}&limit=${limit.value}`
            : isPublicAlbum.value
            ? `/api/pub/album/${albumId.value}/photos?page=${page.value}&limit=${limit.value}&sort=dateTaken&order=asc`
            : `/api/v1/album/${albumId.value}?page=${page.value}&limit=${limit.value}&sort=dateTaken&order=asc`
        const response = await $fetch<{ success: boolean; data: any }>(photoApiUrl)

        // Populate photographers from album data (only once)
        if (page.value === 1 && response.data) {
            const photographersMap = new Map()
            const activeUploaders = response.data.filtersData?.uploaders || response.data.uploaders || []
            const ownerId = response.data.ownerId || response.data.owner?.id

            activeUploaders.forEach((u: any) => {
                photographersMap.set(u.id, {
                    id: u.id,
                    name: u.name || 'Unknown',
                    instagram: u.instagram || null,
                    avatar: u.avatar || null,
                    role: u.id === ownerId ? 'Owner' : 'Collaborator'
                })
            })

            if (photographersMap.size === 0 && response.data.owner) {
                const owner = response.data.owner
                photographersMap.set(owner.id, {
                    id: owner.id,
                    name: owner.name || 'Unknown',
                    instagram: owner.instagram || null,
                    avatar: owner.avatar || null,
                    role: 'Owner'
                })
            }

            photographers.value = Array.from(photographersMap.values())
        }

        if (response.data.photos) {
            photos.value = response.data.photos
        }

        if (response.data.pagination) {
            hasMore.value = response.data.pagination.hasMore
        }
    } catch (err) {
        console.error('Failed to load photos:', err)
    } finally {
        loadingPhotos.value = false
        fillViewportIfNeeded()
    }
}

const loadMorePhotos = async () => {
    if (loadingMore.value || !hasMore.value) return

    loadingMore.value = true
    try {
        const nextPage = page.value + 1
        const loadMoreUrl = isPictureGroup.value && !showingAllPhotos.value
            ? `/api/v1/share-links/${token}/photos`
            : isPublicAlbum.value
            ? `/api/pub/album/${albumId.value}/photos`
            : `/api/v1/album/${albumId.value}`
        const response = await $fetch<{ success: boolean; data: any }>(loadMoreUrl, {
            params: { page: nextPage, limit: limit.value, sort: 'dateTaken', order: 'asc' }
        })

        if (response.data.photos && response.data.photos.length > 0) {
            photos.value = [...photos.value, ...response.data.photos]
            page.value = nextPage
        }

        if (response.data.pagination) {
            hasMore.value = response.data.pagination.hasMore
        } else {
            hasMore.value = false
        }
    } catch (err) {
        console.error('Failed to load more photos:', err)
    } finally {
        loadingMore.value = false
        // Large screens: first page(s) may not fill the viewport, so the
        // sentinel stays visible and IntersectionObserver never re-fires.
        fillViewportIfNeeded()
    }
}


onUnmounted(() => {
    if (infiniteScrollObserver) infiniteScrollObserver.disconnect()
    resetTheme()
    applyAccent(siteSettings.value.accentColor)
})

// Infinite Scroll
let infiniteScrollObserver: IntersectionObserver | null = null

// On large screens the first page(s) may not fill the viewport, so the
// sentinel is already visible and IntersectionObserver only fires once (when
// hasMore was still false) — it never re-fires because the intersection state
// never changes. This checks whether the sentinel is currently in view and
// loads the next page if so.
let fillViewportTimer: ReturnType<typeof setTimeout> | null = null
function fillViewportIfNeeded() {
    if (fillViewportTimer) clearTimeout(fillViewportTimer)
    fillViewportTimer = setTimeout(() => {
        const el = sentinelRef.value
        if (!el || loadingPhotos.value || loadingMore.value || !hasMore.value) return
        const rect = el.getBoundingClientRect()
        const inView = rect.top <= window.innerHeight && rect.bottom >= 0
        if (inView) loadMorePhotos()
    }, 150)
}

watch(sentinelRef, (el) => {
    if (infiniteScrollObserver) {
        infiniteScrollObserver.disconnect()
        infiniteScrollObserver = null
    }

    if (el) {
        infiniteScrollObserver = new IntersectionObserver((entries) => {
            if (entries[0]?.isIntersecting && hasMore.value) {
                loadMorePhotos()
            }
        }, { rootMargin: '200px' })
        infiniteScrollObserver.observe(el)
    }
})

// Helpers
const formatDate = (timestamp: number) => {
    return new Date(timestamp * 1000).toLocaleDateString(undefined, {
        year: 'numeric',
        month: 'long',
        day: 'numeric',
    })
}

// Viewer Actions
const openPhotoViewer = (index: number) => {
    selectedPhotoIndex.value = index
}

const closePhotoViewer = () => {
    selectedPhotoIndex.value = null
}

const previousPhoto = () => {
    if (selectedPhotoIndex.value !== null && selectedPhotoIndex.value > 0) {
        selectedPhotoIndex.value--
    }
}

const nextPhoto = () => {
    if (selectedPhotoIndex.value !== null && selectedPhotoIndex.value < photos.value.length - 1) {
        selectedPhotoIndex.value++
    }
}
</script>

<style scoped>
.slide-up-enter-active,
.slide-up-leave-active {
    transition: transform 0.25s ease, opacity 0.25s ease;
}
.slide-up-enter-from,
.slide-up-leave-to {
    transform: translateY(100%);
    opacity: 0;
}
</style>
