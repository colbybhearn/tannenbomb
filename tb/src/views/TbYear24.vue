<template>
  <YearRecap :year="2024">
    <template #intro>
      We glowed bright into '25! Thank you to everyone who came out, helped, and gave to AXIA.
      Relive the night below.
    </template>

    <div class="insta">
      <iframe
        src="https://www.instagram.com/p/DETApgdyXTT/embed/captioned/"
        title="TannenBomb 2024 on Instagram"
        loading="lazy"
        scrolling="no"
        allowtransparency="true"
        allowfullscreen
      />
      <a href="https://www.instagram.com/p/DETApgdyXTT/" target="_blank" rel="noopener" class="btn">
        View on Instagram →
      </a>
    </div>
  </YearRecap>
</template>

<script>
import YearRecap from '../components/YearRecap.vue'

export default {
  name: 'TbYear24',
  components: { YearRecap }
}
</script>

<style scoped>
.insta {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 16px;
}
.insta iframe {
  width: 100%;
  max-width: 540px;
  height: 760px;
  border: 1px solid var(--line);
  border-radius: var(--radius);
  background: #fff;
}
@media (max-width: 480px) {
  .insta iframe { height: 640px; }
}
</style>
