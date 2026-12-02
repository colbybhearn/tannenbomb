<template>
  <YearRecap :year="2024" :photos="photos">
    <template #intro>
      We glowed bright into '25! Thank you to everyone who came out, helped, and gave to AXIA.
      Relive the night below.
    </template>
  </YearRecap>
</template>

<script>
import YearRecap from '../components/YearRecap.vue'

export default {
  name: 'TbYear24',
  components: { YearRecap },
  data: () => ({
    photos: [
      { src: require('@/assets/2024/bonfire.png'), alt: 'The bonfire' },
      { src: require('@/assets/2024/show.png'), alt: 'The fireworks show' },
      { src: require('@/assets/2024/show2.png'), alt: 'Fireworks over the pond' },
      { src: require('@/assets/2024/sparks.png'), alt: 'Sparks flying' },
      { src: require('@/assets/2024/hearns.png'), alt: 'The crew' }
    ]
  })
}
</script>
