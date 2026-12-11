<template>
  <div class="terminal-panel divide-y divide-border">
    <article v-for="post in posts" :key="post.slug" class="group px-4 py-5">
      <div :class="post.type !== 'audio-mix' && post.image ? 'grid gap-4 md:grid-cols-[10rem_1fr]' : ''">
        <RouterLink v-if="post.type !== 'audio-mix' && post.image" :to="post.path" class="block">
          <img
            :src="post.image"
            :alt="post.imageAlt || post.title"
            class="terminal-image aspect-[4/3] w-full border border-border object-cover md:w-40"
            loading="lazy"
            decoding="async"
          />
        </RouterLink>
        <div>
          <p class="terminal-title text-xs uppercase text-muted-foreground">
            &gt; <time :datetime="post.date">{{ formatDate(post.date) }}</time> | {{ postLabel(post.type) }}
          </p>
          <h2 class="terminal-title text-lg font-semibold uppercase tracking-normal">
            <RouterLink v-if="post.type !== 'audio-mix'" :to="post.path" class="hover:underline">
              {{ post.title }}
            </RouterLink>
            <template v-else>{{ post.title }}</template>
          </h2>
          <p class="mt-2 max-w-2xl text-sm leading-6 text-muted-foreground">
            {{ post.description }}
          </p>
          <div v-if="post.type === 'audio-mix'" class="mt-3">
            <iframe
              :src="post.embedUrl"
              :title="`Mixcloud player for ${post.title}`"
              class="block w-full border-0"
              height="130"
              loading="lazy"
              allow="encrypted-media; fullscreen; autoplay; idle-detection; speaker-selection; web-share"
            ></iframe>
            <a :href="post.externalUrl" class="mt-2 inline-block text-sm underline">View on Mixcloud</a>
          </div>
          <div v-if="post.tags?.length" class="mt-3 flex flex-wrap gap-2">
            <RouterLink
              v-for="tag in tagLinks(post)"
              :key="tag.label"
              :to="tag.path"
              class="border border-border bg-secondary px-2 py-1 text-xs uppercase text-secondary-foreground hover:bg-accent hover:text-accent-foreground"
            >
              {{ tag.label }}
            </RouterLink>
          </div>
        </div>
      </div>
    </article>
  </div>
</template>

<script setup lang="ts">
import { RouterLink } from 'vue-router'
import { posts as allPosts, type Post } from '@/lib/content/posts'
import { eligibleTopicSummaries, linkForTag } from '@/lib/topics'

defineProps<{
  posts: Post[]
}>()

const topics = eligibleTopicSummaries(allPosts)

function tagLinks(post: Post) {
  return (post.tags || []).map((tag) => linkForTag(tag, topics))
}

function formatDate(date: string) {
  const hasTime = date.includes('T')
  return new Intl.DateTimeFormat('en', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    ...(hasTime ? { hour: 'numeric', minute: '2-digit', timeZone: 'America/Vancouver' } : {}),
  }).format(new Date(hasTime ? date : `${date}T00:00:00`))
}

function postLabel(type: Post['type']) {
  if (type === 'audio-mix') return 'Audio Mix'
  return type === 'graphic-art' ? 'Graphic Art' : 'Development'
}
</script>
