const items = document.querySelectorAll('.features-card, .scenes-card');

items.forEach((el) => el.classList.add('reveal'));

const io = new IntersectionObserver(
    (entries) => {
        entries.forEach((entry) => {
            if (entry.isIntersecting) {
                entry.target.classList.add('is-visible');
                io.unobserve(entry.target);   // 出现过一次就不再看了
            }
        });
    },
    { threshold: 0.15 }               // 露出 15% 就算进入
);

items.forEach((el) => io.observe(el));