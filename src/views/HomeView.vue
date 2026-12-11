<template>
  <div class="home">
    <SentencesComponent :sentences="sentences" />
    <p>
      &copy;&nbsp;Thibaut Goelff et tous les gens qui m’ont suggéré des phrases.
      <br>
      <a href="https://github.com/Thib-G/pasevident.be"><AppIcon name="github" />&nbsp;Source</a>
    </p>
  </div>
</template>

<script>
// @ is an alias to /src
import sentences from '@/assets/sentences';
import AppIcon from '@/components/AppIcon.vue';
import SentencesComponent from '@/components/SentencesComponent.vue';

export default {
  name: 'HomeView',
  data() {
    return {
      sentences,
    };
  },
  components: {
    AppIcon,
    SentencesComponent,
  },
};
</script>
